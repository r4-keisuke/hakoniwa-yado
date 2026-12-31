// npm test: 作る、保存する、うつす、電波なしで開く、新しい版に入れかわる、をためす
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import vm from 'node:vm';
import { build } from '../tools/build.mjs';
import { tameshi } from '../tools/tameshi.mjs';
import { start, wait } from './play.mjs';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('ok', m); };
const doc = p => new URL('../docs/' + p, import.meta.url), html = readFileSync(doc('index.html'), 'utf8');

// 画面のファイル
const made = build(); ok(made.html === html && made.sw === readFileSync(doc('sw.js'), 'utf8'), 'docs/ は src/ から作った最新のもの');
ok(!/(?:https?:)?\/\/[a-z0-9.-]+\.[a-z]{2,}/i.test(html), '外の住所から何も読みこまない');
for (const m of html.matchAll(/(?:href|src)="(\.\/[^"]+)"|url\((\.\/[^)]+)\)/g)) assert.ok(existsSync(doc(m[1] || m[2])), m[0]);
const mf = JSON.parse(readFileSync(doc('manifest.webmanifest'), 'utf8')); ok(mf.start_url === './' && mf.scope === './' && mf.icons.every(i => { const p = readFileSync(doc(i.src)); return i.sizes === p.readUInt32BE(16) + 'x' + p.readUInt32BE(20); }), 'アプリの設定とアイコン');

// 作る
const a = start(), g = a.game; a.click('#house'); a.click('#newEmpty'); ok(g.S.objs.length === 0, '何もない庭');
a.card('ひのき'); const bath = g.sel; ok(bath?.t === 'bath' && bath.w === 4 && bath.d === 3, '品物をおすと庭に出る');
a.drag(a.at(bath.x + 4, bath.y + 3), a.at(bath.x + 6, bath.y + 4)); ok(bath.w === 6 && bath.d === 4, '角を引くと大きくなる');
a.drag(a.at(bath.x + 1.5, bath.y + 1.5), a.at(3.5, 3.5)); ok(bath.x === 2 && bath.y === 2, '指で動く');
a.click('[data-part="c"]'); a.click('[data-v="4"]'); ok(bath.c === 4, '湯の色が変わる'); a.click('[data-act="back"]'); a.click('[data-act="turn"]'); ok(bath.w === 4 && bath.d === 6, '回る');
a.click('[data-act="del"]'); ok(!g.S.objs.length, '消える'); a.click('#undo'); ok(g.S.objs.length === 1, 'もどせる');
a.click('[data-cat="house"]'); a.card('客室'); a.click('[data-act="done"]'); a.click('#gsize2'); a.click('[data-g="w"][data-v="1"]'); a.click('#gdone'); ok(g.GW === 17, '庭が広がる');
a.toki('yoru'); a.click('#wx'); a.click('[data-wx="snow"]'); ok(g.S.toki === 'yoru' && g.weather === 'snow', '夜と天気'); let came = 0; for (let i = 0; i < 60; i++) { a.run(1); came = Math.max(came, g.guests.length); } g.render(); ok(came >= 2, 'お客さんが来る ' + came + '人');

// 保存
await wait(30); const b = start({ saved: a.saved() }); ok(b.game.S.objs.length === 2 && b.game.S.wx === 'snow' && b.game.GW === 17, '開き直しても宿が残る');
const old = start({ saved: JSON.stringify({ cur: 'q', inns: { q: { name: '前の宿', floor: 's'.repeat(256), objs: '[{"t":"sakura","x":15,"y":15,"r":0,"c":0}]', t: 1 } } }) }); ok(old.game.GW === 16 && old.game.S.objs.length === 1 && old.game.S.wx === 'sun', '前の形の宿も開く');
const broken = start({ saved: '{"cur":"q","inns":{"q":{"name":5,"floor":"x","objs":"[{\\"t\\":\\"room\\",\\"w\\":9999},null,5]"}}}' }); ok(!broken.errors.length, 'こわれたデータでも止まらない');

// ひかえ: 書き出して、別の機器で開く。今ある宿は変えない
const open = async q => { q.click('#more'); q.click('#move'); await wait(60); }, pick = async (q, f) => { Object.defineProperty(q.$('file'), 'files', { value: [f], configurable: true }); q.$('file').onchange(); await wait(80); };
let file = null; a.win.navigator.canShare = () => true; a.win.navigator.share = async o => { file = o.files[0]; }; await open(a); a.click('#fileOut'); for (let i = 0; i < 50 && !file; i++) await wait(20); ok(file && (await file.text()).startsWith('YADO1:'), 'ファイルに書き出す ' + file.size + '字');
const c = start(); c.click('#house'); c.click('#newEmpty'); c.card('岩'); c.click('[data-act="done"]'); await open(c); const mine = c.game.store.cur, inns = () => Object.keys(c.game.store.inns).length, k = inns(), before = c.game.store.inns[mine].objs;
for (const bad of [new File(['こわれたファイル'], 'a.txt'), new File([(await file.text()).slice(0, 150)], 'b.txt'), new File([new Uint8Array(5000)], 'c.png'), new File([], 'd.txt')]) await pick(c, bad); ok(inns() === k && c.game.store.cur === mine, 'こわれたファイルでは何も変わらない');
await pick(c, file); ok(inns() > k && c.game.store.inns[mine].objs === before, 'ファイルを開くと宿がふえ、前の宿はそのまま'); const k2 = inns(); await open(c); await pick(c, file); ok(inns() === k2, '2回開いてもふえない');

// おふろ場を動かしても、よそのかべや、あとから下に入った物は、ついてこない
{
  const q = start(), g = q.game, K = (x, y, c = 0) => ({ t: 'kabe', x, y, r: 0, c }), row = (y, n = 16) => Array.from({ length: n }, (_, x) => K(x, y)), inn = (objs, gw = 16, gd = 16) => g.loadInn({ gw, gd, floor: 'g'.repeat(gw * gd), objs }), pos = l => l.map(o => o.x + ',' + o.y).join(' '), drag = (o, dx, dy) => q.drag(q.at(o.x + .5, o.y + 1.5), q.at(o.x + .5 + dx, o.y + 1.5 + dy), 10);
  inn(row(8)); q.click('[data-cat="room"]'); q.choose('木の内湯'); q.tap(q.at(8, 8.5)); ok(!g.ghost.ok && g.S.objs.length === 16, 'かべの上には、置けない'); q.click('[data-act="oku"]'); ok(g.S.objs.length === 16 && g.ghost, '「置く」をおしても、置かれない'); q.click('[data-act="yame"]'); ok(!g.sel && !g.tool, 'やめる');
  // 庭の上に動かした時は、湯ぶねの上にかさねられる。決定するまでは、いっしょに動かない。決定したら、おふろ場の物になる
  inn([{ t: 'bath', x: 7, y: 7, w: 3, d: 3, r: 0, c: 0, rim: 'rock', round: 0 }, { t: 'room', x: 0, y: 0, w: 6, d: 6, r: 0, c: 0, wall: 0, f: 't' }, { t: 'dana', x: 1, y: 0, r: 0, c: 0 }]); const [r, b, t] = ['room', 'bath', 'dana'].map(k => g.S.objs.find(o => o.t === k)); q.hold(q.at(3.5, 4.5)); ok(g.sel === r, 'おふろ場を選ぶ'); const put = (dx, dy) => q.drag(q.at(r.x + 3.5, r.y + 5.5), q.at(r.x + 3.5 + dx, r.y + 5.5 + dy), 12);
  put(6, 6); ok([r.x, r.y, t.x, t.y, b.x].join() === '6,6,7,6,7', '中の物だけが、いっしょに動く'); put(0, 4); ok([r.y, t.y, b.y].join() === '6,6,7' || b.y === 7, 'まだ決定していない時は、下にあった湯ぶねは動かない');
  q.click('[data-act="done"]'); if (r.y !== 6) { inn(g.S.objs.map(o => ({ ...o }))); } inn([{ t: 'bath', x: 7, y: 7, w: 3, d: 3, r: 0, c: 0, rim: 'rock', round: 0 }, { t: 'room', x: 6, y: 6, w: 6, d: 6, r: 0, c: 0, wall: 0, f: 't' }]); { const [r, b] = ['room', 'bath'].map(k => g.S.objs.find(o => o.t === k)); q.hold(q.at(7.5, 11.5)); q.drag(q.at(7.5, 11.5), q.at(5.5, 9.5), 10); ok([r.x, r.y, b.x, b.y].join() === '4,4,5,5', 'はじめから中にある湯ぶねは、いっしょに動く'); }
  // かべの上には、動かせない。外からつづいているかべは、中を通っていても動かない。中だけのしきりは、動く
  inn([...row(9), { t: 'room', x: 4, y: 0, w: 6, d: 6, r: 0, c: 0, wall: 0, f: 't' }, K(5, 1), K(5, 2)]); { const r = g.S.objs.find(o => o.t === 'room'), line = g.S.objs.filter(o => o.y === 9), inside = g.S.objs.filter(o => o.t === 'kabe' && o.y < 3); q.hold(q.at(8.5, 4.5)); q.drag(q.at(8.5, 4.5), q.at(8.5, 9.5), 12); ok(r.y === 0 && line.every(o => o.y === 9), 'よそのかべの上には、動かせない'); q.drag(q.at(8.5, 4.5), q.at(9.5, 6.5), 12); ok(r.y === 2 && inside.map(o => o.x + ',' + o.y).join(' ') === '6,3 6,4', '中のしきりは、いっしょに動く'); }
  inn([...row(9), { t: 'room', x: 4, y: 7, w: 6, d: 6, r: 0, c: 0, wall: 0, f: 't' }]); { const r = g.S.objs.find(o => o.t === 'room'), was = pos(g.S.objs.filter(o => o.t === 'kabe')); q.hold(q.at(8.5, 11.5)); q.drag(q.at(8.5, 11.5), q.at(8.5, 5.5), 14); ok(r.y === 1 && pos(g.S.objs.filter(o => o.t === 'kabe')) === was, '外からつづくかべは、のこる'); q.click('#undo'); ok(g.S.objs.find(o => o.t === 'room').y === 7, 'もどせる'); }
  ok(!q.errors.length, 'おふろ場を動かして、エラーが出ない');
}
// 部屋のゆか: ちょんとおすと部屋ぜんぶ、なぞるとなぞったマスだけ。庭では1マスだけ
{
  const q = start(), g = q.game, w = 20, L = (x0, y0, x1, y1) => { const l = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) l.push({ t: 'kabe', x, y, r: 0, c: 5 }); return l; }, all = [...L(2, 2, 12, 2), ...L(2, 8, 12, 8), ...L(2, 3, 2, 7), ...L(7, 3, 7, 7), ...L(12, 3, 12, 7)], n = c => [...g.S.floor].filter(q => q === c).length, at = (x, y) => g.S.floor[y * w + x];
  g.loadInn({ gw: w, gd: w, floor: 'g'.repeat(w * w), objs: [...all, { t: 'shi', k: 'yasumi', x: 8, y: 3, w: 4, d: 3, r: 0 }] }); q.click('[data-cat="floor"]'); q.card('たたみ'); q.tap(q.at(4.5, 5.5)); ok(n('m') === 20 && at(3, 3) === 'm' && at(6, 7) === 'm' && at(7, 5) === 'g' && at(8, 3) === 'g', 'おした部屋だけ、ぜんぶたたみになる'); q.click('#undo'); ok(!n('m'), '1回でもどせる'); q.click('#redo'); ok(n('m') === 20, 'やり直せる');
  q.card('赤じゅうたん'); q.drag(q.at(3.5, 4.5), q.at(5.5, 4.5), 8); ok(n('r') === 3 && n('m') === 17, 'なぞると、なぞったマスだけ変わる'); q.card('明るい木'); q.tap(q.at(9.5, 6.5)); ok(n('h') === 20 && at(8, 3) === 'h', '設備の下のゆかも、いっしょに変わる'); q.tap(q.at(15.5, 15.5)); ok(n('h') === 21 && at(15, 15) === 'h', '庭では、1マスだけ'); q.tap(q.at(2.8, 5.5)); ok(n('h') === 21 + 21 && at(2, 5) === 'h', 'かべをおしても、近い部屋のゆかが変わる');
  q.click('[data-cat="kabe"]'); q.card('かべを消す'); q.tap(q.at(2.5, 5.5)); ok(!g.nav().ins[5 * w + 4] && at(4, 5) === 'h', 'かべを消して部屋でなくなっても、ぬったゆかは残る'); await wait(30); ok(start({ saved: q.saved() }).game.S.floor === g.S.floor, '開き直しても、ゆかが残る');
  // おふろ場でも、合うゆかだけえらべる
  g.loadInn({ gw: w, gd: w, floor: 'g'.repeat(w * w), objs: [{ t: 'room', x: 4, y: 4, w: 6, d: 6, r: 0, c: 0, wall: 0, f: 't' }] }); q.hold(q.at(6.5, 6.5)); q.click('[data-part="f"]'); q.click('[data-v="7"]'); ok(g.sel.f === 'm', 'おふろ場のゆかも、たたみにできる'); g.render(); ok(!q.errors.length, 'ゆかをかえて、エラーが出ない');
}
// 部屋のかべとおふろ場は、角だけでふれていても、すき間なくつながって部屋になる
{
  const q = start(), g = q.game, L = (x0, y0, x1, y1, c = 5) => { const l = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) l.push({ t: 'kabe', x, y, r: 0, c }); return l; }, room = { t: 'room', x: 1, y: 2, w: 5, d: 5, r: 0, c: 0, wall: 0, f: 't' }, at = (x, y) => g.S.objs.find(o => o.t === 'kabe' && o.x === x && o.y === y), inn = l => { g.loadInn({ gw: 16, gd: 16, floor: 'g'.repeat(256), objs: l }); g.render(); return g.nav().ins; };
  let ins = inn([room, ...L(6, 1, 11, 1), ...L(11, 2, 11, 6), ...L(6, 7, 11, 7)]); ok(ins[4 * 16 + 8] > 0 && !ins[12 * 16 + 8], '角でつながって部屋になる'); ok(at(6, 1).tg && at(6, 1).m[1] === '1' && at(6, 7).m[1] === '1', '角へのばしてかく'); ins = inn([room, ...L(6, 2, 11, 2), ...L(11, 3, 11, 5), ...L(6, 6, 11, 6)]); ok(ins[4 * 16 + 8] > 0 && at(6, 2).tg && !at(6, 6).tg, 'おくのかべの線まで、曲げてつなぐ'); ins = inn([room, ...L(7, 1, 11, 1), ...L(11, 2, 11, 6), ...L(6, 7, 11, 7)]); ok(!ins[4 * 16 + 8], '1マスあいていれば、部屋にならない');
  ok(!q.errors.length, 'つなぎ目で、エラーが出ない');
}
// 戸ののれんで、男女を分ける
{
  const q = start(), g = q.game, w = 26, ring = (x0, y0, x1, y1, ds) => { const l = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x === x0 || x === x1 || y === y0 || y === y1) { const d = ds.find(d => d[0] === x && d[1] === y); l.push(d ? { t: 'kabe', x, y, r: 0, c: 6, ...(d[2] === undefined ? {} : { who: d[2] }), ...(d[3] ? { h: d[3] } : {}) } : { t: 'kabe', x, y, r: 0, c: 5 }); } return l; }, bath = (x, y) => [{ t: 'shi', k: 'rokka', x, y, w: 4, d: 3, r: 0 }, { t: 'bath', x: x + 5, y, w: 4, d: 3, r: 0, c: 0, rim: 'hinoki', round: 0 }], inn = objs => { g.loadInn({ gw: w, gd: 18, toki: 'hiru', wx: 'sun', floor: 'g'.repeat(w * 18), objs }); }, bench = { t: 'bench', x: 12, y: 14, r: 0, c: 0 }, door = (x, y) => g.S.objs.find(o => o.t === 'kabe' && o.c === 6 && o.x === x && o.y === y);
  // 前からある戸は、そのまま。新しい戸は、のれんなし
  inn(ring(0, 0, 11, 10, [[5, 10]])); ok(door(5, 10).who === 4 && !('who' in JSON.parse(g.snap())[1].find(o => o.c === 6)), '前の宿の戸は、見た目もセーブも今までと同じ'); q.click('[data-cat="kabe"]'); q.card('部屋の戸'); q.tap(q.at(15.5, 5.5)); ok(door(15, 5).who === undefined || door(15, 5).who === 0, '新しい戸は、のれんなし'); q.card('部屋の戸'); q.hold(q.at(15.5, 5.5)); ok(g.sel === door(15, 5), '戸をえらぶ'); q.click('[data-part="who"]'); q.click('[data-v="2"]'); ok(g.sel.who === 1, '男にする'); g.render(); await wait(30); ok(start({ saved: q.saved() }).game.S.objs.find(o => o.x === 15).who === 1, '開き直しても、のれんが残る'); q.click('#undo'); ok(!door(15, 5).who, 'もどせる');
  // 男の人は男の戸、女の人は女の戸だけを通る。子どもは、どちらでもいい
  const run = (objs, sec, at) => { inn(objs); const r = { bad: 0, over: 0, stop: 0, use: {}, seen: [0, 0, 0] }, still = new Map(), seen = new Set(); for (let i = 0; i < sec * 20; i++) { at?.(i / 20); const was = new Map(g.guests.map(e => [e, Math.floor(e.y) * w + Math.floor(e.x)])); g.step(.05); const to = g.nav().to; for (const e of g.guests) { const c = Math.floor(e.y) * w + Math.floor(e.x), v = g.whose(e), k = e.x.toFixed(2) + e.y.toFixed(2) + e.st, l = still.get(e); if (!l || l[0] !== k) still.set(e, [k, i]); else if (i - l[1] > 900) r.stop++; if (e.over) r.over++; if (!seen.has(e)) { seen.add(e); r.seen[v]++; } if (was.get(e) !== c && to[c] && v && to[c] !== v) r.bad++; if (e.at && e.st === 'stay' && e.at.t === 'bath') { const n = (e.at.x < 12 ? 'L' : 'R') + v; r.use[n] = 1; } } } return r; };
  const L = d => [...ring(0, 0, 11, 10, d), ...bath(1, 1)], R = d => [...ring(13, 0, 24, 10, d), ...bath(14, 1)]; let a = run([...L([[5, 10, 1]]), ...R([[18, 10, 2]]), bench], 500); ok(!a.bad && !a.over && !a.stop && a.use.L1 && a.use.R2 && !a.use.L2 && !a.use.R1, '男の人は男の戸、女の人は女の戸だけ'); ok(g.nav().only === 0 && [...g.nav().rooms.values()].map(r => r.who).join() === '1,2', '部屋も、男湯と女湯になる');
  a = run([...L([[5, 10, 1], [2, 10, 0]]), bench], 500); ok(!a.bad && !a.stop && a.use.L1 && a.use.L2, 'のれんのない戸があれば、だれでも入れる'); a = run([...L([[5, 10, 1]]), bench], 500); ok(!a.bad && !a.stop && g.nav().only === 1 && a.seen[1] > a.seen[2] && !a.use.L2, '男湯だけの宿には、男の人が多く来る');
  a = run([...L([[5, 10, 1]]), ...R([[18, 10, 2]]), bench], 500, t => { if (t === 200) { for (const o of g.S.objs) if (o.who === 1 || o.who === 2) o.who = 3 - o.who; g.changed(); } }); ok(!a.over && !a.stop && a.use.L2 && a.use.R1, 'とちゅうでのれんをかえても、とじこめられない'); a = run([...L([[4, 10, 1, 1], [5, 10, 1, 1], [6, 10, 1, 1]]), ...R([[18, 10, 2, 2], [19, 10, 2, 2]]), bench], 400); ok(!a.bad && !a.over && !a.stop && a.use.L1 && a.use.R2 && !a.use.L2 && !a.use.R1, 'はばの広い戸でも、男女が分かれる'); ok(!q.errors.length, '男女の戸で、エラーが出ない');
}
// 置き方: カードをえらぶ → 庭をおす → かりの物を合わせる → 置く
{
  const q = start(), g = q.game, inn = objs => g.loadInn({ gw: 16, gd: 16, toki: 'hiru', floor: 'g'.repeat(256), objs }), n = () => g.S.objs.length, room = [0, 1, 2, 3, 4, 5, 6, 7].flatMap(a => [0, 1, 2, 3, 4, 5, 6, 7].filter(b => !a || a === 7 || !b || b === 7).map(b => ({ t: 'kabe', x: a, y: b, r: 0, c: a === 4 && b === 7 ? 6 : 5 })));
  inn(room); await wait(30); const n0 = n(), saved = q.saved(), undo = () => !q.$('undo').disabled;
  for (const [cat, name, x, y] of [['bath', 'ひのき', 11, 11], ['room', '木の内湯', 11, 11], ['house', '客室', 11, 11], ['naka', 'くつ箱', 4, 4], ['set', 'かさ', 11, 11], ['kaza', 'ちょうちん', 11, 11], ['niwa', 'さくら', 11, 11], ['kabe', 'のれんの門', 11, 11]]) {
    q.click(`[data-cat="${cat}"]`); const b = q.choose(name); ok(n() === n0 && !g.sel && b.getAttribute('aria-pressed') === 'true', name + ': えらんだだけでは、何も置かれない'); g.render();
    q.tap(q.at(x + .5, y + .5)); g.render(); const o = g.sel; ok(o && !o.id && g.ghost.ok && n() === n0 && Math.abs(o.x + g.dimOf(o)[0] / 2 - x - .5) <= 2.4 && Math.abs(o.y + g.dimOf(o)[1] / 2 - y - .5) <= 2.4, name + ': おした所に、かりの物が出る'); ok(!undo() && !g.nav().blk[11 * 16 + 11], name + ': かりの物は、人の道にも、もどすにも入らない');
    q.click('[data-act="oku"]'); ok(n() === n0 + 1 && g.S.objs.at(-1).id > 0 && g.sel === g.S.objs.at(-1) && !g.tool && undo(), name + ': 「置く」で置かれ、えらんだままになる'); const part = q.$('panel').querySelectorAll('[data-part]').length; ok(part === ({ naka: 0 }[cat] ?? part) && (part > 0 || cat === 'naka'), name + ': すぐに色や形をかえられる ' + part); q.click('[data-act="done"]'); q.tap(q.at(13.5, 3.5)); q.tap(q.at(13.5, 13.5)); ok(n() === n0 + 1 && !g.sel && !q.$('cards').querySelector('[aria-pressed="true"]'), name + ': 庭をおしても、次は出ない'); q.click('#undo'); ok(n() === n0 && !undo(), name + ': 1回でもどる'); q.click('[data-cat="bath"]'); g.changed(); q.game.loadInn({ gw: 16, gd: 16, toki: 'hiru', floor: 'g'.repeat(256), objs: room });
  }
  // 動かす、広げる、回す、色を変える、べつの所をおす、やめる
  q.choose('ひのき'); q.tap(q.at(11.5, 11.5)); let o = g.sel; const [x0, y0] = [o.x, o.y]; q.drag(q.at(o.x + 1.5, o.y + 1.5), q.at(o.x + 2.5, o.y + 2.5)); ok(g.sel.x === x0 + 1 && g.sel.y === y0 + 1 && !g.sel.id, 'かりの物を、指で動かせる'); o = g.sel; q.drag(q.at(o.x + o.w, o.y + o.d), q.at(o.x + o.w + 1, o.y + o.d)); ok(g.sel.w === 5, '角で広げられる'); q.click('[data-act="turn"]'); ok(g.sel.w === 3 && g.sel.d === 5, '回せる'); q.click('[data-part="c"]'); q.click('[data-v="4"]'); ok(g.sel.c === 4 && !undo(), '色を変えられる。まだ、もどすには入らない'); q.click('[data-act="back"]');
  q.tap(q.at(2.5, 12.5)); ok(g.sel.x < 4 && g.sel.w === 3 && g.sel.d === 5 && g.sel.c === 4, 'べつの所をおすと、そこへ動く'); q.click('[data-act="yame"]'); ok(!g.sel && !g.tool && n() === n0 && !undo(), 'やめると、消える'); q.choose('ひのき'); q.tap(q.at(11.5, 11.5)); await wait(30); ok(start({ saved: q.saved() }).game.S.objs.length === n0, 'かりの物は、とじると残らない'); q.click('[data-act="yame"]');
}
{
  // 同じ物を、つづけて置く。大きさも同じ。置けない所では、わけが出て置かれない。長くおすと、置いてある物をえらべる
  const q = start(), g = q.game, n = () => g.S.objs.length; g.loadInn({ gw: 16, gd: 16, toki: 'hiru', floor: 'g'.repeat(256), objs: [] }); q.click('[data-cat="niwa"]'); q.choose('さくら'); q.tap(q.at(2.5, 2.5)); q.click('[data-part="c"]'); q.click('[data-v="2"]'); q.click('[data-act="back"]'); q.click('[data-act="tsuzu"]'); ok(n() === 1 && !g.sel && !q.$('panel').hidden && q.$('cards').hidden && q.$('panel').querySelectorAll('button').length === 1, '「つづけて置く」で、1つ目が置かれて、ボタンは「やめる」だけ'); g.render();
  for (const [x, y] of [[5, 2], [8, 2]]) q.tap(q.at(x + .5, y + .5)); ok(g.S.objs.map(o => [o.x, o.y, o.c, o.r].join()).join(' ') === '2,2,2,0 5,2,2,0 8,2,2,0', '庭をおすだけで、同じ色の物がつづけて置かれる'); q.tap(q.at(5.5, 2.5)); q.hold(q.at(8.5, 2.5)); ok(n() === 3 && !g.sel && g.tool, '物のあるマスには、置かれない'); q.click('#undo'); ok(n() === 2 && g.tool, '1つずつもどせて、まだつづく'); q.tap(q.at(8.5, 2.5)); const v0 = g.view.x; q.drag(q.at(12.5, 12.5), q.at(13.5, 11.5)); ok(n() === 3 && g.view.x !== v0, 'なぞると、庭が動く'); q.click('[data-act="yame"]'); ok(!g.tool && !g.sel && !q.$('cards').hidden && !q.$('cards').querySelector('[aria-pressed="true"]'), '「やめる」で終わる'); q.tap(q.at(11.5, 5.5)); ok(n() === 3 && !g.sel, 'やめたあとは、置かれない'); q.choose('さくら');
  q.tap(q.at(11.5, 2.5)); q.drag(q.at(11.5, 2.5), q.at(8.5, 2.5)); ok(!g.ghost.ok && g.sel.x === 8, 'ほかの物の上にも、かりの物は出る'); g.render(); q.click('[data-act="oku"]'); ok(n() === 3 && g.sel, '置けない所には、置かれない'); q.click('[data-act="yame"]'); q.choose('さくら'); q.hold(q.at(5.5, 2.5)); ok(g.sel === g.S.objs[1] && !g.tool, '長くおすと、置いてある物をえらべる'); q.click('[data-act="more"]'); ok(!g.sel.id && n() === 3, 'コピーも、かりの物から'); q.click('[data-act="oku"]'); ok(n() === 4 && !g.tool, 'コピーを置く');
  q.choose('さくら'); const [vx] = [g.view.x]; q.drag(q.at(12.5, 12.5), q.at(13.5, 11.5)); ok(g.view.x !== vx && n() === 4 && !g.sel, 'えらんでいる間も、庭を動かせる'); q.click('[data-cat="naka"]'); q.choose('フロント'); ok(!g.tool && g.away, '部屋がなければ、わけを見せる');
  // カードを上へ引っぱって、庭へ持っていく。横になぞっただけでは出ない
  q.click('[data-cat="bath"]'); const b = q.choose('岩'); b.click(); const P = (type, x, y, to = b) => to.dispatchEvent(new (q.win.PointerEvent || q.win.MouseEvent)(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, pointerId: 1 })); const at = q.at(9, 9); P('pointerdown', 300, 560); P('pointermove', 340, 556); P('pointerup', 340, 556); ok(!g.sel && !g.tool, '横になぞっただけでは、出ない'); P('pointerdown', 100, 560); P('pointermove', 260, 520); ok(!g.sel, 'ななめでも、カードの列の中では出ない'); P('pointermove', 420, 440); ok(g.sel && !g.sel.id, 'ななめに引いても、庭に入れば出る'); P('pointerup', 420, 440); b.click(); q.click('[data-act="yame"]'); P('pointerdown', 300, 560); P('pointermove', 302, 530); ok(g.sel && !g.sel.id, '上へ引くと、指の先に出る'); for (let i = 1; i <= 8; i++) P('pointermove', 302 + (at[0] - 302) * i / 8, 530 + (at[1] - 530) * i / 8); P('pointerup', ...at); b.click(); ok(g.sel && !g.sel.id && g.tool && n() === 4 && Math.abs(g.sel.x + g.sel.w / 2 - 9) < 5, 'はなした所に、かりの物が残る'); q.click('[data-act="oku"]'); ok(n() === 5, '置く'); ok(!q.errors.length, '置き方で、エラーが出ない');
}
// つづけて置く: 広さと向きも同じ。見る向きをまわしても、つづけられる。コピーからもつづけられる
{
  const q = start(), g = q.game; g.loadInn({ gw: 20, gd: 20, toki: 'hiru', floor: 'g'.repeat(400), objs: [] }); q.click('[data-cat="bath"]'); q.choose('ひのき'); q.tap(q.at(3, 3)); let o = g.sel; q.drag(q.at(o.x + o.w, o.y + o.d), q.at(o.x + o.w + 1, o.y + o.d)); q.click('[data-act="turn"]'); const z = [g.sel.w, g.sel.d].join(); q.click('[data-act="tsuzu"]'); q.tap(q.at(10, 5)); q.tap(q.at(16, 5)); ok(g.S.objs.length === 3 && g.S.objs.every(b => [b.w, b.d].join() === z && b.r === g.S.objs[0].r && !('kz' in b)), '同じ広さと向きで、つづけて置く ' + z);
  g.mawasu(); g.render(); q.tap(q.at(15, 15)); ok(g.S.objs.length === 4 && new Set(g.S.objs.map(b => [b.w, b.d, b.r].join())).size === 1, 'まわしたあとも、同じ向き'); q.click('[data-act="yame"]'); g.mawasu(); g.mawasu(); g.mawasu();
  q.click('[data-cat="set"]'); q.choose('ベンチ'); q.tap(q.at(10, 17)); q.click('[data-act="oku"]'); q.click('[data-act="more"]'); q.click('[data-act="tsuzu"]'); const n = g.S.objs.length; q.tap(q.at(8.5, 12.5)); ok(n === 6 && g.S.objs.length === 7 && g.S.objs.at(-1).t === 'bench', 'コピーからも、つづけて置ける'); await wait(30); ok(start({ saved: q.saved() }).game.S.objs.length === 7 && !q.errors.length && !q.leaks().length, 'ほぞんされる');
  // 戸を1つ置いたら、のれんとはばをすぐに選べる。なぞって引いたかべは、つづけて引ける
  q.click('[data-cat="kabe"]'); q.choose('部屋のかべ'); q.drag(q.at(1.5, 9.5), q.at(5.5, 9.5)); ok(g.tool?.k === 'kabe' && !g.sel, 'かべは、つづけて引ける'); q.choose('部屋の戸'); q.tap(q.at(3.5, 9.5)); ok(!g.tool && g.sel?.x === 3 && [...q.$('panel').querySelectorAll('[data-part]')].map(b => b.dataset.part).join() === 'c,who,haba', '戸は、置いてすぐに のれんとはばを選べる');
}
// 色や形をかえられる物は、どれも、置く前と、置いてすぐに、同じものを選べる
{
  const q = start({ w: 1180, h: 820 }), g = q.game, ps = () => [...q.$('panel').querySelectorAll('[data-part]')].map(b => b.dataset.part).join(), l = []; let n = 0; const wall = []; for (let y = 6; y < 18; y++) for (let x = 6; x < 18; x++) if (x === 6 || x === 17 || y === 6 || y === 17) wall.push({ t: 'kabe', x, y, r: 0, c: x === 10 && y === 17 ? 6 : 5 });
  for (const cat of ['bath', 'room', 'house', 'kabe', 'naka', 'set', 'kaza', 'niwa']) { const go = () => { g.loadInn({ gw: 24, gd: 24, toki: 'hiru', floor: 'g'.repeat(576), objs: cat === 'naka' ? wall : [] }); q.click(`[data-cat="${cat}"]`); return [...q.$('cards').children]; }, m = go().length; for (let i = 0; i < m; i++) { const b = go()[i]; b.click(); if (g.tool?.k !== 'oku') continue; q.tap(q.at(12, 12)); const a = ps(), o = g.sel; q.click('[data-act="oku"]'); n++; const it = g.ITEMS[g.sel.t]; if (ps() !== a || it?.cols > 1 && !a || !g.sel.id) l.push(b.getAttribute('aria-label')); } } ok(n > 45 && !l.length, `置いてすぐに選べる ${n} ` + l);
}
// ちょうちんは、4つの向きに回せて、開き直しても向きが残る
{
  const q = start(), g = q.game; g.loadInn({ gw: 12, gd: 12, floor: 'g'.repeat(144), objs: [] }); q.click('[data-cat="kaza"]'); q.card('ちょうちん'); const o = g.sel, rs = new Set(); for (let i = 0; i < 4; i++) { rs.add(o.r); g.render(); q.click('[data-act="turn"]'); } ok(rs.size === 4 && o.r === 0, 'ちょうちんが、4つの向きに回る'); q.click('[data-act="turn"]'); q.click('[data-act="done"]'); await wait(30); ok(start({ saved: q.saved() }).game.S.objs[0].r === o.r && o.r > 0, '開き直しても、向きが残る'); q.click('[data-cat="niwa"]'); q.card('さくら'); ok(!q.doc?.querySelector?.('[data-act="turn"]'), '木は、今までと同じで回さない');
}

// 部屋を動かすと中の物もついてくる。行き先の物と重なるなら動かさない(前は重なって、次に開いたとき片方が消えた)
{
  const q = start(), g = q.game; g.loadInn({ gw: 16, gd: 16, floor: 'g'.repeat(256), objs: [{ t: 'room', x: 0, y: 8, w: 6, d: 5, r: 0, c: 0, wall: 1, f: 't' }, { t: 'matsu', x: 1, y: 11, r: 0, c: 0 }, { t: 'cho', x: 1, y: 14, r: 0, c: 0 }] });
  const room = g.S.objs.find(o => o.t === 'room'), pos = () => g.S.objs.map(o => [o.t, o.x, o.y].join()).join(' '), was = pos(), P = g.P; const go = n => { const from = P(room.x + 4.5, room.y + 1.5), to = P(room.x + 4.5, room.y + 1.5 + n); q.hold(from); q.drag(from, to, 6); };
  go(3); ok(pos() === was, '部屋の中の物が、ほかの物と重なる所へは動かない'); go(-3); ok(pos() !== was && g.S.objs.every(o => g.fits(o, g.S.objs)), 'あいた所へは、中の物ごと動く');
}

// どのボタンにも、いつも見える短い名前がある
{
  const q = start(), named = e => [...e].every(b => { const t = b.querySelector('span')?.textContent.trim() || ''; return t && t.length <= 6; });
  for (const b of q.$('tabs').children) { q.click(b); assert.ok(named(q.$('cards').children), b.textContent); } ok(named(q.$('tabs').children), '種類と品物の名前が、いつも出ている(6文字まで)');
  for (const o of q.game.S.objs.slice()) { q.game.pick(o); assert.ok(named(q.$('panel').querySelectorAll('button')), o.t); for (const b of q.$('panel').querySelectorAll('[data-part]')) { q.click(`[data-part="${b.dataset.part}"]`); assert.ok(named(q.$('panel').querySelectorAll('button')), o.t + b.dataset.part); q.click('[data-act=back]'); } } ok(true, '変える所、色、形の名前も出ている');
  ok(named(q.win.document.querySelectorAll('.bar .b')), '上のボタンにも名前がある');
}

// 置いてある物は、長くおした時だけ選べる。軽くさわったり、なぞったりしても、物は動かない
{
  const q = start(), g = q.game; g.loadInn({ gw: 16, gd: 16, floor: 's'.repeat(256), objs: [{ t: 'tanu', x: 8, y: 8, r: 0, c: 0 }, { t: 'pon', x: 3, y: 3, r: 0, c: 0 }, { t: 'kabe', x: 12, y: 4, r: 0, c: 0 }] }); g.render(); const [o, p, k] = g.S.objs, mid = (e, z = 6) => { const [w, d] = g.dimOf(e); return q.at(e.x + w / 2, e.y + d / 2, z); }, was = g.snap(), at0 = { ...g.view };
  for (const e of [o, p, k]) { q.tap(mid(e)); ok(!g.sel, '軽くさわっても、選ばない ' + e.t); q.hold(mid(e), .3); ok(!g.sel, '短くおしても、選ばない ' + e.t); }
  g.view.x = at0.x; q.drag(mid(o), [mid(o)[0] - 90, mid(o)[1] - 40]); ok(!g.sel && g.snap() === was && (g.view.x !== at0.x || g.view.y !== at0.y), 'なぞると、物ではなく庭の方が動く');
  { const a = mid(o); q.touch('pointerdown', a); q.wait(.2); for (let i = 1; i <= 9; i++) q.touch('pointermove', [a[0] + i * 6, a[1]]); q.wait(1); q.touch('pointerup', [a[0] + 54, a[1]]); ok(!g.sel && g.snap() === was, 'とちゅうで動かしたら、止まっていても選ばない'); }
  { const a = mid(o); q.touch('pointerdown', a, 1); q.wait(.2); q.touch('pointerdown', [a[0] + 120, a[1]], 2); q.wait(1); ok(!g.sel, '2本の指では選ばない'); q.touch('pointerup', a, 1); q.touch('pointerup', [a[0] + 120, a[1]], 2); }
  { const a = mid(o); q.touch('pointerdown', a); q.touch('pointermove', [a[0] + 6, a[1] + 5]); q.wait(.6); ok(g.sel === o, '指が少しゆれても、長くおせば選べる'); q.touch('pointerup', [a[0] + 6, a[1] + 5]); ok(g.sel === o && g.snap() === was, 'はなしただけでは動かない'); }
  q.drag(mid(o), q.at(10.5, 9.5, 6)); ok(o.x === 10 && o.y === 9, '選んだ物は、そのまま指で動かせる'); q.tap(mid(p)); ok(!g.sel, 'ほかの所を軽くおすと、選ぶのをやめる');
  { const a = mid(p), b = q.at(6 + 1.5, 10 + 1, 6); q.touch('pointerdown', a); q.wait(.6); ok(g.sel === p, '長くおすと選べる'); for (let i = 1; i <= 8; i++) q.touch('pointermove', [a[0] + (b[0] - a[0]) * i / 8, a[1] + (b[1] - a[1]) * i / 8]); q.touch('pointerup', b); ok(p.x !== 3 && p.y !== 3 && g.sel === p, '長くおしたまま、つづけて動かせる'); }
  q.hold(mid(k)); ok(g.sel === k, 'かべも、長くおすと選べる'); q.click('[data-act="done"]'); ok(!q.errors.length, 'まちがいなし');
}
// 2本の指でさわっても、ページごと大きくならない。大きくなるのは庭だけ
{
  const allow = [...html.matchAll(/([^{}]*)\{[^{}]*?touch-action:([^;}!]+)/g)].map(m => [m[1].trim(), m[2].trim()]);
  ok(allow.some(([s]) => s.endsWith('html,body')) && allow.some(([s]) => s.endsWith('button')) && allow.every(([s, v]) => /zoomed/.test(s) || !/manipulation|pinch-zoom|auto/.test(v)), 'ページの拡大をゆるす所がない');
  const q = start(), send = (e, type, n) => { const v = new q.win.Event(type, { bubbles: true, cancelable: true }); if (n) v.touches = Array(n).fill({}); e.dispatchEvent(v); return v.defaultPrevented; };
  const all = [q.$('cv'), q.$('tabs').children[0], q.$('cards').children[0], q.$('more'), q.$('zin'), q.$('move'), q.$('code'), q.win.document.body];
  ok(all.every(e => send(e, 'touchmove', 2) && send(e, 'gesturestart') && send(e, 'gesturechange')), '庭、下の欄、上のボタン、メニューのどこでも、2本の指では動かない');
  ok(all.every(e => !send(e, 'touchmove', 1)), '1本の指の横スクロールは、そのまま');
  const wide = () => { const [a] = q.at(0, 0), [b] = q.at(4, 0); return b - a; }, w0 = wide(); q.touch('pointerdown', [500, 300], 1); q.touch('pointerdown', [600, 300], 2); for (let i = 1; i <= 10; i++) { q.touch('pointermove', [500 - i * 10, 300], 1); q.touch('pointermove', [600 + i * 10, 300], 2); } q.touch('pointerup', [400, 300], 1); q.touch('pointerup', [700, 300], 2);
  ok(wide() > w0 * 1.5, '庭は、2本の指で大きくなる'); ok([...html.matchAll(/#(?:code|nameIn)\{[^}]*?(\d+)px\/|#nameIn\{[^}]*?font-size:(\d+)px/g)].map(m => +(m[1] || m[2])).filter(n => n >= 16).length === 2, '文字を入れる所は16px以上');
  // もし大きくなってしまったら、どこでも指をとじてもどせる
  const view = { scale: 1, on: [], addEventListener(t, f) { this.on.push(f); } }, z = start({ view }), root = z.win.document.documentElement, set = s => { view.scale = s; view.on.forEach(f => f()); }, two = () => { const v = new z.win.Event('touchmove', { bubbles: true, cancelable: true }); v.touches = [{}, {}]; z.$('cv').dispatchEvent(v); return v.defaultPrevented; };
  ok(!root.classList.contains('zoomed') && two(), 'ふだんは止めている'); set(2); ok(root.classList.contains('zoomed') && !two(), 'ページが大きいときは、じゃまをしない'); set(1); ok(!root.classList.contains('zoomed') && two(), 'もどったら、また止める'); ok(!q.errors.length && !z.errors.length, 'まちがいなし');
}

// お湯の種類: たんさん湯はあわ、すいそ湯はもや。ふつうの湯ぶねと同じように使えて、保存しても残る
{
  const q = start(), g = q.game; g.loadInn({ gw: 20, gd: 20, floor: 'g'.repeat(400), objs: [] }); const placed = [];
  for (const [name, c] of [['たんさん湯', 6], ['すいそ湯', 7]]) { q.card(name); const o = g.sel; assert.ok(o.t === 'bath' && o.c === c, name); q.drag(q.at(o.x + o.w, o.y + o.d), q.at(o.x + o.w + 1, o.y + o.d + 1)); q.click('[data-part="rim"]'); q.click('[data-v="1"]'); q.click('[data-act="back"]'); q.click('[data-act="turn"]'); ok(o.w === 4 && o.d === 5 && o.rim === 'rock' && o.c === c, name + 'を置く、広げる、ふちを変える、回す'); if (c === 6) q.drag(q.at(o.x + 2, o.y + 2.5), q.at(3, 3.5)); q.click('[data-act="done"]'); placed.push(o); }
  q.card('つぼ湯'); q.click('[data-part="c"]'); q.click('[data-v="6"]'); ok(g.sel.c === 6, 'ほかの湯ぶねも、お湯をえらべる'); q.click('[data-act="done"]'); q.card('ひのき'); ok(g.sel.c === 0, 'ふつうの湯ぶねは、とうめいのまま'); q.click('[data-act="done"]');
  const shot = () => { g.render(); return q.$('cv').getContext('2d').getImageData(0, 0, 2360, 1200).data; }, part = (d, o) => { const [x, y] = q.at(o.x + o.w / 2, o.y + o.d / 2, 3), l = []; for (let b = -20; b < 20; b += 2) for (let a = -40; a < 40; a += 2) { const n = ((Math.round(y * 2) + b) * 2360 + Math.round(x * 2) + a) * 4; l.push(d[n] + d[n + 1] + d[n + 2]); } return l; }, gap = (a, b) => a.filter((v, i) => v !== b[i]).length;
  g.guests.length = 0; const s0 = shot(), p0 = placed.map(o => part(s0, o)); g.step(.4); g.guests.length = 0; const s1 = shot(), p1 = placed.map(o => part(s1, o)); ok(p0.every((l, i) => gap(l, p1[i]) > 8), 'あわももやも動く'); ok(gap(p0[0], p0[1]) > 200, 'たんさん湯とすいそ湯は、ちがう絵');
  q.run(120); ok(!q.errors.length && g.guests.some(e => e.at?.c >= 6 || e.prev?.c >= 6), 'お客さんが入る'); q.toki('yoru'); q.run(2); g.render(); await wait(30);
  const kinds = z => z.game.S.objs.map(o => o.t + o.c).sort().join(), again = start({ saved: q.saved() }); ok(kinds(again) === 'bath0,bath6,bath7,tsubo6', '開き直しても残る');
  let f2 = null; q.win.navigator.canShare = () => true; q.win.navigator.share = async o => { f2 = o.files[0]; }; await open(q); q.click('#fileOut'); await wait(20); const to = start(); await open(to); await pick(to, f2); ok(Object.values(to.game.store.inns).some(i => { const l = typeof i.objs === 'string' ? JSON.parse(i.objs) : i.objs; return l.map(o => o.t + (o.c || 0)).sort().join() === 'bath0,bath6,bath7,tsubo6'; }), 'ひかえのファイルでも残る');
}

// 黒湯: ふちは茶色くすけ、まん中は黒っぽい。夜でも茶色のまま見える
{
  const q = start(), g = q.game; g.loadInn({ gw: 14, gd: 14, floor: 's'.repeat(196), objs: [] }); q.card('黒湯'); const o = g.sel; ok(o.t === 'bath' && o.c === 8 && o.rim !== 'granite', '黒湯のカードで置ける。黒い石とは別'); for (let i = 0; i < 2; i++) q.drag(q.at(o.x + o.w, o.y + o.d), q.at(o.x + o.w + 1, o.y + o.d + 1)); q.click('[data-act="done"]'); q.card('つぼ湯'); q.click('[data-part="c"]'); q.click('[data-v="8"]'); ok(g.sel.c === 8, 'ほかの湯ぶねでもえらべる'); q.click('[data-act="done"]');
  const seen = () => { g.guests.length = 0; g.render(); const d = q.$('cv').getContext('2d').getImageData(0, 0, 2360, 1200).data, rgb = (x, y) => { const [a, b] = q.at(x, y, 4), l = [0, 0, 0]; for (let v = -6; v < 6; v++) for (let u = -10; u < 10; u++) { const n = ((Math.round(b * 2) + v) * 2360 + Math.round(a * 2) + u) * 4; for (let k = 0; k < 3; k++) l[k] += d[n + k] / 240; } return l; }; return [rgb(o.x + o.w / 2 + .4, o.y + o.d / 2 + .4), rgb(o.x + o.w - .62, o.y + o.d / 2 + .3)]; };
  const [mid, edge] = seen(), sum = c => c[0] + c[1] + c[2]; ok(mid[0] > mid[2] + 20 && sum(mid) < 330 && sum(mid) > 110 && sum(edge) > sum(mid) + 60, 'まん中は茶色がかった黒、ふちは明るい ' + [mid, edge].map(c => c.map(Math.round)).join(' / '));
  q.toki('yoru'); q.run(3); const [dark] = seen(); ok(dark[0] > dark[2] + 10 && sum(dark) > 100, '夜でも茶色が分かる ' + dark.map(Math.round)); await wait(30); ok(start({ saved: q.saved() }).game.S.objs.map(e => e.t + e.c).sort().join() === 'bath8,tsubo8' && !q.errors.length, '開き直しても残る');
}

// 入口と出口: 青い取っ手で、かべにそって動かせる
{
  const q = start(), g = q.game; g.loadInn({ gw: 18, gd: 16, floor: 's'.repeat(288), objs: [{ t: 'room', x: 4, y: 3, w: 8, d: 6, r: 0, c: 0, wall: 0, f: 't' }] }); const o = g.S.objs[0], pack = () => JSON.parse(g.snap())[1][0], old = JSON.stringify(pack()); q.hold(q.at(8, 5)); ok(g.sel === o && g.handles().filter(h => h.door).length === 1, '部屋をえらぶと、入口の取っ手が出る');
  const pull = (k, cells) => { const h = g.handles().find(e => e.door === k), s = h.s % 2 ? [0, 1] : [1, 0], a = q.at(0, 0), b = q.at(...s); q.drag(h.p, [h.p[0] + (b[0] - a[0]) * cells, h.p[1] + (b[1] - a[1]) * cells]); };
  pull('p1', 2); ok(pack().p1 === 5, '入口が2マス右へ動く'); q.click('#undo'); ok(JSON.stringify(pack()) === old, 'もどすと、前と同じ保存の形'); q.click('#redo'); q.hold(q.at(8, 5)); pull('p1', 9); ok(pack().p1 === 6, 'はしで止まる');
  q.click('[data-part="d2"]'); q.click('[data-v="3"]'); ok(g.handles().filter(h => h.door).length === 2 && pack().p2 === undefined, '出口にも取っ手が出る'); pull('p2', -2); ok(pack().p2 === 0 && pack().p1 === 6, '出口だけが動く'); q.drag(q.at(12, 9), q.at(9, 9)); ok(pack().w === 5 && pack().p1 === 3 && pack().p2 === 0, 'せまくすると、かべの中におさまる');
  q.drag(q.at(4, 3), q.at(3, 2)); ok(pack().x === 3 && pack().p1 === 4 && pack().p2 === 1, '左上を広げても、出口は同じ場所'); await wait(30); const z = start({ saved: q.saved() }); ok(JSON.stringify(JSON.parse(z.game.snap())[1]) === JSON.stringify(JSON.parse(g.snap())[1]), '開き直しても残る'); q.click('[data-act="back"]'); q.click('[data-act="turn"]'); ok(pack().p1 === undefined && pack().r === 3, '向きをかえると、まん中にもどる'); ok(!q.errors.length, 'まちがいなし');
  // 広げる指が2本になったら、動かす前にもどる
  const h = g.handles().find(e => e.door === 'p1').p; q.touch('pointerdown', h, 1); q.touch('pointermove', [h[0] + 60, h[1] - 30], 1); q.touch('pointermove', [h[0] + 90, h[1] - 45], 1); q.touch('pointerdown', [600, 200], 2); ok(pack().p1 === undefined, '2本目の指で、やめられる'); q.touch('pointerup', h, 1); q.touch('pointerup', [600, 200], 2);
}
// 出口がどこにあっても、前がふさがっていても、お客さんは止まらない
for (const [n, p1, p2, x] of [['はし', 0, 6, []], ['中がふさがった入口', 5, 0, [{ t: 'iwa', x: 12, y: 7 }, { t: 'iwa', x: 13, y: 7 }]], ['外がふさがった出口', 3, 6, [{ t: 'iwa', x: 14, y: 6 }, { t: 'iwa', x: 14, y: 7 }]]]) {
  const q = start(), g = q.game; g.loadInn({ gw: 20, gd: 16, floor: 's'.repeat(320), objs: [{ t: 'room', x: 7, y: 0, w: 7, d: 8, r: 0, c: 1, wall: 1, f: 't', d2: 1, p1, p2 }, { t: 'dana', x: 7, y: 4, r: 0, c: 0 }, { t: 'bath', x: 8, y: 0, w: 5, d: 3, r: 0, c: 0, rim: 'hinoki', round: 0 }, { t: 'bath', x: 15, y: 1, w: 5, d: 5, r: 0, c: 0, rim: 'rock', round: 1 }, ...x.map(e => ({ r: 0, c: 0, ...e }))] });
  const still = new Map(); let stop = 0, inn = 0, leave = 0, seen = new Set(); for (let i = 0; i < 6000; i++) { g.step(.05); for (const e of g.guests) { const k = e.x.toFixed(2) + e.y.toFixed(2) + e.st, l = still.get(e); if (!l || l[0] !== k) still.set(e, [k, i]); else if (i - l[1] > 900) stop++; if (e.at?.t === 'bath' && e.at.y === 0) inn++; } for (const e of seen) if (!g.guests.includes(e)) leave++; seen = new Set(g.guests); }
  ok(!stop && inn > 0 && leave > 3 && !q.errors.length, `出口の場所: ${n}(帰った人 ${leave})`);
}

// かべ: なぞって置く、角やT字でつながる、消す、よけて歩く
{
  const q = start(), g = q.game, inn = (objs, gw = 18, gd = 16) => g.loadInn({ gw, gd, floor: 's'.repeat(gw * gd), objs }), walls = () => g.S.objs.filter(o => o.t === 'kabe').map(o => [o.x, o.y, o.c].join()).sort().join(' '), at = (x, y) => g.S.objs.find(o => o.t === 'kabe' && o.x === x && o.y === y), draw = () => { g.step(.05); g.render(); };
  const trail = pts => { let p = q.at(...pts[0]); q.touch('pointerdown', p); for (const e of pts.slice(1)) { const z = q.at(...e); for (let i = 1; i <= 24; i++) q.touch('pointermove', [p[0] + (z[0] - p[0]) * i / 24 + (i % 4 - 1.5) * 4, p[1] + (z[1] - p[1]) * i / 24]); p = z; } q.touch('pointerup', p); };
  inn([{ t: 'bath', x: 10, y: 9, w: 4, d: 4, r: 0, c: 0, rim: 'rock', round: 0 }]); q.click('[data-cat="kabe"]'); ok([...q.$('cards').children].map(b => b.textContent).join() === '白いかべ,板のかべ,石がき,タイルのかべ,竹の目かくし,部屋のかべ,部屋の戸,のれんの門,かべを消す', 'かべの分類に、かべに近い物がまとまっている');
  q.card('白いかべ'); trail([[2.5, 2.5], [8.5, 2.5], [8.5, 6.5]]); draw(); ok(walls() === ['2,2', '3,2', '4,2', '5,2', '6,2', '7,2', '8,2', '8,3', '8,4', '8,5', '8,6'].map(e => e + ',0').sort().join(' '), '1回なぞるだけで、まっすぐなかべと角ができる'); ok(at(8, 2).m === '0220' && at(5, 2).m === '2200' && at(2, 2).m === '2000', '角とはしの形が決まる');
  trail([[5.5, 2.5], [5.5, 5.5]]); draw(); ok(at(5, 2).m === '2220', 'T字につながる'); trail([[5.5, 2.5], [5.5, .5]]); draw(); ok(at(5, 2).m === '2222', '十字につながる'); q.click('#undo'); draw(); ok(at(5, 2).m === '2220', 'もどすと、つながりももどる');
  q.card('板のかべ'); trail([[9.5, 6.5], [12.5, 6.5]]); draw(); ok(at(8, 6).m === '1002' && at(9, 6).m === '2100', 'ちがうかべどうしも、すき間なくつながる'); trail([[8.5, 10.5], [12.5, 10.5]]); ok(!at(10, 10) && at(9, 10), '湯ぶねの上には置けない'); const n = walls(); trail([[8.5, 10.5], [9.5, 10.5]]); ok(walls() === n, '同じ所をなぞっても変わらない'); q.card('石がき'); trail([[8.5, 10.5], [9.5, 10.5]]); ok(at(8, 10).c === 2, 'ちがうかべでなぞると、ぬりかえられる');
  q.card('かべを消す'); trail([[2.5, 2.5], [7.5, 2.5]]); draw(); ok(!at(2, 2) && !at(7, 2) && at(8, 2).m === '0020' && g.S.objs.some(o => o.t === 'bath'), 'なぞって消せる。ほかの物は消えない'); q.touch('pointerdown', q.at(8.5, 3.5)); q.touch('pointerdown', [20, 20], 2); ok(!!at(8, 3), '2本目の指でやめられる'); q.touch('pointerup', [20, 20], 2); q.touch('pointerup', q.at(8.5, 3.5)); q.card('かべを消す');
  await wait(30); ok(start({ saved: q.saved() }).game.S.objs.filter(o => o.t === 'kabe').map(o => [o.x, o.y, o.c].join()).sort().join(' ') === walls(), '開き直しても残る'); q.hold(q.at(8.5, 4.5, 10)); ok(g.sel?.t === 'kabe', '1つだけえらぶこともできる'); q.click('[data-part="c"]'); q.click('[data-v="4"]'); ok(g.sel.c === 4, 'えらんだかべだけ、種類をかえられる'); q.click('[data-act="back"]'); q.click('[data-act="del"]');
  inn([{ t: 'room', x: 2, y: 2, w: 7, d: 6, r: 0, c: 0, wall: 1, f: 't' }, ...[2, 3, 4].map(x => ({ t: 'kabe', x, y: 4, r: 0, c: 3 })), { t: 'kabe', x: 1, y: 4, r: 0, c: 1 }]); draw(); ok(at(2, 4).m === '2100' && at(1, 4).m === '1000', '部屋のかべにもくっつく'); q.hold(q.at(7, 6)); q.drag(q.at(7, 6), q.at(10, 7)); ok(at(5, 5) && at(7, 5) && at(1, 4), '部屋を動かすと、中のかべもいっしょに動く'); ok(!q.errors.length, 'まちがいなし');
  // 前からある竹の目かくしは、そのまま残る
  inn([{ t: 'take2', x: 2, y: 2, r: 0, c: 1 }, { t: 'kabe', x: 5, y: 2, r: 0, c: 4 }]); draw(); ok(g.S.objs[0].t === 'take2' && g.S.objs[0].c === 1 && at(5, 2).m === '0100', '前の竹の目かくしは残り、新しいかべがつながる');
}
{
  const run = (label, objs, sec, check) => { const q = start(), g = q.game; g.loadInn({ gw: 16, gd: 14, floor: 's'.repeat(224), objs }); const still = new Map(); let stop = 0, through = 0, tub = 0, left = 0, seen = new Set(); for (let i = 0; i < sec * 20; i++) { g.step(.05); for (const e of g.guests) { const k = e.x.toFixed(2) + e.y.toFixed(2) + e.st, l = still.get(e); if (!l || l[0] !== k) still.set(e, [k, i]); else if (i - l[1] > 900) stop++; if (!e.over && g.S.objs.some(o => o.t === 'kabe' && o.x === Math.floor(e.x) && o.y === Math.floor(e.y))) through++; if (e.at?.t === 'bath') tub++; } for (const e of seen) if (!g.guests.includes(e)) left++; seen = new Set(g.guests); check?.(g, i); } g.render(); ok(!stop && !through && left > 0 && !q.errors.length, `${label}(帰った人 ${left})`); return tub; };
  const line = (x0, y0, x1, y1) => { const l = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) l.push({ t: 'kabe', x, y, r: 0, c: 0 }); return l; }, bath = { t: 'bath', x: 5, y: 4, w: 5, d: 4, r: 0, c: 0, rim: 'rock', round: 1 }, ring = [...line(3, 2, 12, 2), ...line(3, 10, 12, 10), ...line(3, 3, 3, 9), ...line(12, 3, 12, 9)];
  ok(run('かべの切れ目を通って湯ぶねへ行く', [bath, ...ring.filter(o => !(o.y === 2 && o.x === 7))], 200) > 0, '遠回りしても入れる');
  let caged = 0; run('かこまれた人は、かべをのりこえて帰る', [bath], 400, (g, i) => { if (caged || i < 1200 || i > 5000) return; caged = g.guests.filter(e => e.x > 4 && e.x < 12 && e.y > 3 && e.y < 10).length; if (caged) { for (const o of ring) g.S.objs.push({ ...o, id: 9000 + g.S.objs.length }); g.changed(); } }); ok(caged > 0, 'かこんだ人数 ' + caged);
}

// 部屋のかべ: ぐるりとかこむと、中が部屋になる
{
  const q = start(), g = q.game, inn = (objs, wx = 'sun', gw = 18, gd = 16) => g.loadInn({ gw, gd, wx, floor: 's'.repeat(gw * gd), objs }), K = (x, y, c = 5) => ({ t: 'kabe', x, y, r: 0, c });
  const ring = (x0, y0, x1, y1, door = '') => { const l = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x === x0 || x === x1 || y === y0 || y === y1) l.push(K(x, y, x + ',' + y === door ? 6 : 5)); return l; };
  const at = (x, y) => g.S.objs.find(o => o.t === 'kabe' && o.x === x && o.y === y), cell = (x, y) => g.ins()[y * g.GW + x], num = () => g.ins().filter(v => v > 0).length, draw = () => { g.step(.05); g.render(); }, said = () => q.$('toast').hidden ? '' : q.$('toast').textContent;
  const trail = pts => { let p = q.at(...pts[0]); q.touch('pointerdown', p); for (const e of pts.slice(1)) { const z = q.at(...e); for (let i = 1; i <= 24; i++) q.touch('pointermove', [p[0] + (z[0] - p[0]) * i / 24, p[1] + (z[1] - p[1]) * i / 24]); p = z; } q.touch('pointerup', p); };
  inn([]); q.click('[data-cat="kabe"]'); q.card('部屋のかべ'); trail([[4.5, 3.5], [9.5, 3.5], [9.5, 8.5], [4.5, 8.5]]); draw(); ok(!num() && !at(6, 3).hi && !said(), 'かこみ終わるまでは、部屋にならない');
  trail([[4.5, 8.5], [4.5, 3.5]]); draw(); ok(num() === 16 && cell(5, 4) > 0 && !cell(4, 4) && !cell(3, 4), '内がわの4×4マスが部屋になる'); ok(/部屋ができた！.*戸/.test(said()), '戸がないときは、つけるように言う'); q.wait(1); q.wait(3);
  ok(at(6, 3).hi && at(4, 6).hi && at(4, 3).hi, 'おくのかべが高くなる'); ok(!at(6, 8).hi && !at(9, 6).hi && !at(9, 8).hi, '手前のかべは低いまま');
  q.card('部屋の戸'); q.tap(q.at(6.5, 8.5)); draw(); ok(at(6, 8).c === 6 && num() === 16, '戸をつけても、部屋のまま'); q.card('かべを消す'); q.tap(q.at(9.5, 5.5)); draw(); ok(!num() && !at(6, 3).hi, 'かべが1マスでも切れると、部屋でなくなる'); q.click('#undo'); draw(); ok(num() === 16 && at(6, 3).hi, 'もどすと、部屋ももどる');
  ok(JSON.parse(g.snap())[1].every(o => Object.keys(o).join() === (o.c === 6 ? 't,x,y,r,c,who' : 't,x,y,r,c')), '保存の形は、ほかのかべと同じで、戸はのれんだけふえる'); await wait(30); const z = start({ saved: q.saved() }); ok(z.game.ins().filter(v => v > 0).length === 16, '開き直しても、部屋のまま');
  q.card('部屋のかべ'); trail([[7.5, 3.5], [7.5, 8.5]]); draw(); ok(num() === 12 && cell(5, 5) !== cell(8, 5) && !at(7, 5).hi, 'かべで2つの部屋に分けられる。間のかべは低い');
  // 庭のはし、角のすきま、ほかの種類のかべ、建物やおふろ場
  inn(ring(0, 0, 5, 5)); ok(num() === 16, '庭のはしにそっていても、部屋になる'); inn(ring(12, 10, 17, 15)); draw(); ok(num() === 16, '手前のはしでも、部屋になる'); inn(ring(0, 0, 5, 5).filter(o => o.x && o.y)); draw(); ok(!num(), '庭のはしは、かべのかわりにならない');
  inn(ring(4, 4, 9, 9).filter(o => o.x !== 9 || o.y !== 9)); ok(!num(), '角があいていると、部屋にならない'); inn(ring(4, 4, 9, 9).map(o => ({ ...o, c: 0 }))); ok(!num(), '外のかべでかこんでも、庭のまま');
  const room = { t: 'room', x: 4, y: 4, w: 5, d: 5, r: 0, c: 0, wall: 0, f: 't' }, house = { t: 'house', st: 'kyaku', x: 5, y: 5, w: 3, d: 2, r: 0, fl: 1, roof: 0, c: 0 };
  inn([house, ...ring(3, 3, 11, 9)]); draw(); ok(num() === 35 && cell(6, 5) > 0, '中に建物があっても、部屋になる'); inn([room, ...ring(2, 2, 12, 11)]); draw(); ok(num() === 72 - 25 && !cell(5, 5), '中におふろ場があっても、部屋になる'); q.hold(q.at(6, 6)); ok(g.sel?.t === 'room', '中のおふろ場もえらべる');
  inn([house, ...ring(4, 5, 9, 9).filter(o => o.y > 6 || o.x > 7 || o.x < 5)]); draw(); ok(num() > 0 && !cell(6, 5), '建物が、かべのかわりになる'); inn([room]); draw(); ok(!num(), 'おふろ場だけのときは、今までと同じ');
  // 雨や雪、あらし: 中の物はぬれない
  inn([...ring(3, 3, 10, 10, '6,10'), { t: 'pon', x: 5, y: 5, r: 0, c: 0 }, { t: 'pon', x: 13, y: 5, r: 0, c: 0 }], 'blizz'); const pon = g.S.objs.filter(o => o.t === 'pon'); ok(g.dry(pon[0]) && !g.dry(pon[1]), '部屋の中には、雪がふらない'); ok(!g.wetNow({ x: 5.5, y: 8.5 }) && g.wetNow({ x: 13.5, y: 12.5 }), '部屋の中では、かさをささない');
  const px = (x, y, wx, toki) => { inn(ring(3, 3, 10, 10, '6,10'), wx); q.toki(toki); q.run(2); g.guests.length = 0; g.render(); const [a, b] = q.at(x, y); return [...q.$('cv').getContext('2d').getImageData(Math.round(a * 2) - 20, Math.round(b * 2) - 10, 40, 20).data].reduce((s, v) => s + v, 0) / 2400; };
  ok(Math.abs(px(6.5, 6.5, 'sun', 'yoru') - px(6.5, 6.5, 'sun', 'hiru')) < 12 && px(13.5, 6.5, 'sun', 'hiru') - px(13.5, 6.5, 'sun', 'yoru') > 30, '夜も、部屋の中は明るい'); ok(Math.abs(px(6.5, 6.5, 'snow', 'hiru') - px(6.5, 6.5, 'sun', 'hiru')) < 2 && Math.abs(px(13.5, 6.5, 'snow', 'hiru') - px(13.5, 6.5, 'sun', 'hiru')) > 4, '雪の日も、ゆかはそのまま');
  // お客さんは戸を通り、中の物で遊ぶ。戸がなければ入らない
  const stay = (door, extra = [], sec = 400, wx = 'sun') => { inn([...ring(3, 3, 12, 11, door), { t: 'pon', x: 5, y: 5, r: 0, c: 0 }, { t: 'momi', x: 9, y: 4, r: 0, c: 0 }, { t: 'dana', x: 4, y: 9, r: 1, c: 0 }, ...extra], wx); const use = new Set(); let through = 0, over = 0, most = 0, stop = 0; const still = new Map(); for (let i = 0; i < sec * 20; i++) { g.step(.05); let n = 0; for (const e of g.guests) { const x = Math.floor(e.x), y = Math.floor(e.y), w = at(x, y), k = e.x.toFixed(2) + e.y.toFixed(2) + e.st, l = still.get(e); if (!l || l[0] !== k) still.set(e, [k, i]); else if (i - l[1] > 900) stop++; if (w && w.c === 5) through++; if (e.over) over++; if (e.at) use.add(e.at.t); if (x > 3 && x < 12 && y > 3 && y < 11) n++; } most = Math.max(most, n); } return { use, through, over, most, stop }; };
  const a = stay('6,11'); ok(['pon', 'momi', 'dana'].every(t => a.use.has(t)) && !a.through && !a.over && !a.stop && a.most > 0, '戸から入って、ピンポン台、マッサージ、着がえだなを使う'); const s = stay('6,11', [], 300, 'blizz'); ok(s.use.has('pon') && !s.through && !s.stop, 'ふぶきの日も、中で遊ぶ');
  const b = stay('', [{ t: 'bath', x: 14, y: 5, w: 3, d: 3, r: 0, c: 0, rim: 'rock', round: 0 }], 200); ok(!b.most && !b.use.has('pon') && b.use.has('bath'), '戸のない部屋には入らない');
  inn([...ring(3, 3, 12, 11, '6,11'), { t: 'pon', x: 5, y: 5, r: 0, c: 0 }, { t: 'momi', x: 9, y: 4, r: 0, c: 0 }]); let inside = 0; for (let i = 0; i < 4000 && inside < 1; i++) { g.step(.05); inside = g.guests.filter(e => e.x > 4 && e.x < 12 && e.y > 4 && e.y < 11).length; } at(6, 11).c = 5; g.changed(); const in0 = g.guests.filter(e => e.x > 4 && e.x < 12 && e.y > 4 && e.y < 11); q.run(200); ok(inside && in0.every(e => !g.guests.includes(e)), '戸を消しても、中の人は帰れる');
  const pic = v => { v.game.guests.length = 0; v.game.render(); return Buffer.from(v.$('cv').getContext('2d').getImageData(0, 0, 2360, 1200).data.buffer); }, last = { gw: 18, gd: 16, wx: 'sun', toki: 'hiru', floor: 's'.repeat(288), objs: [{ t: 'iwa', x: 8, y: 8, r: 0, c: 0 }] }, u = start(), w = start(); u.game.loadInn({ ...last, objs: ring(0, 0, 8, 8) }); pic(u); u.game.loadInn(last); w.game.loadInn(last); ok(pic(u).equals(pic(w)), '部屋をなくすと、絵にも残らない');
  ok(!q.errors.length, '部屋のかべで、エラーが出ない');
}

// 部屋の中の設備: 種類と広さを決めると、中の物がならぶ。部屋の中にだけ置ける
{
  const q = start(), g = q.game, K = (x, y, c = 5) => ({ t: 'kabe', x, y, r: 0, c }), shi = (k, x, y, w, d, r = 0) => ({ t: 'shi', k, x, y, w, d, r }), inn = (objs, wx = 'sun', gw = 20, gd = 18) => g.loadInn({ gw, gd, wx, floor: 's'.repeat(gw * gd), objs }), KS = Object.keys(g.SHI), has = k => g.S.objs.filter(o => o.t === 'shi' && (!k || o.k === k));
  const ring = (x0, y0, x1, y1, ...doors) => { const l = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x === x0 || x === x1 || y === y0 || y === y1) l.push(K(x, y, doors.includes(x + ',' + y) ? 6 : 5)); return l; };
  // どの種類も、どの広さと向きでも、使う所があり、手前から歩いて行ける。広いほど、中の物がふえる
  let bad = [], n = 0; for (const k of KS) for (let r = 0; r < 4; r++) { for (let w = 2; w <= 10; w++) for (let d = 2; d <= 10; d++) { const o = { ...shi(k, 0, 0, w, d, r) }, blk = new Set(g.shiBlk(o).map(String)), seats = g.shiSeats(o), front = ([x, y]) => [y === d - 1, x === w - 1, y === 0, x === 0][r], q0 = []; for (let y = 0; y < d; y++) for (let x = 0; x < w; x++) if (front([x, y])) { if (blk.has(x + ',' + y)) bad.push([k, r, w, d, 'front']); q0.push([x, y]); } const seen = new Set(q0.map(String)); while (q0.length) { const [x, y] = q0.pop(); for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (a >= 0 && b >= 0 && a < w && b < d && !blk.has(a + ',' + b) && !seen.has(a + ',' + b)) { seen.add(a + ',' + b); q0.push([a, b]); } } if (!seats.length || seats.some(s => !seen.has(String(s.cell)))) bad.push([k, r, w, d, seats.length]); n++; }
    const many = [2, 4, 6, 8, 10].map(e => g.shiPlan(shi(k, 0, 0, e, e, r)).pc.length); if (many.some((v, i) => i && v <= many[i - 1])) bad.push([k, r, many]); }
  ok(!bad.length && n === KS.length * 324, `設備 ${KS.length}種類、${n}通りの広さと向きで、中の物にとどく ` + JSON.stringify(bad.slice(0, 3)));
  // 置く: 部屋がないときは、置かずに絵で教える。部屋があれば、その中へ
  inn([]); q.click('[data-cat="naka"]'); q.card('フロント'); ok(!has().length && g.away && !g.sel, '庭には置けず、絵で教える'); g.render(); ok(g.S.name && g.GW === 20 && !g.S.objs.length, '教える絵をかいても、宿はそのまま'); q.wait(5); ok(!g.away, '絵は、しばらくすると消える');
  inn(ring(2, 2, 15, 14, '8,14')); q.choose('フロント'); q.tap(q.at(8.5, 6)); q.click('[data-act="oku"]'); const o = has('uke')[0]; g.pick(o); ok(o && g.sel === o && o.w === 5 && o.d === 4 && g.sits(o, g.S.objs), 'おした所の、部屋の中に置ける'); ok(o.y === 3 || o.x === 3, 'せなかが、かべにつく');
  q.drag(q.at(o.x + o.w, o.y + o.d), q.at(o.x + o.w + 1, o.y + o.d + 2)); ok(o.w === 6 && o.d === 6, '角を引くと、広がる'); q.click('[data-act="turn"]'); ok(o.r === 3 && g.sits(o, g.S.objs), '回しても、部屋の中におさまる');
  const was = [o.x, o.y].join(); q.drag(q.at(o.x + 3, o.y + 3), q.at(17, 16)); ok([o.x, o.y].join() === was && g.away && g.sel === o, '外へ動かすと、もどって、絵で教える'); q.wait(5); q.click('[data-act="done"]');
  q.card('くつ箱'); q.click('[data-act="done"]'); const snap = JSON.parse(g.snap())[1].filter(e => e.t === 'shi'); ok(snap.length === 2 && Object.keys(snap[0]).join() === 't,k,x,y,w,d,r', '保存するのは、種類と広さと向きだけ'); await wait(30); ok(JSON.stringify(JSON.parse(start({ saved: q.saved() }).game.snap())[1]) === JSON.stringify(JSON.parse(g.snap())[1]), '開き直しても残る');
  // かべを消しても、設備は消えない。そのまま開き直せる
  q.click('[data-cat="kabe"]'); q.card('かべを消す'); q.tap(q.at(2.5, 8.5)); ok(!g.ins().some(v => v > 0) && has().length === 2, 'かべを消しても、設備は残る'); await wait(30); ok(start({ saved: q.saved() }).game.S.objs.filter(e => e.t === 'shi').length === 2, 'かべのない宿も、開き直せる'); q.run(5); g.render();
  // ロッカーとドライヤーは、おふろ場にも置ける。フロントは置けない
  inn([{ t: 'room', x: 2, y: 2, w: 10, d: 9, r: 0, c: 0, wall: 0, f: 't' }]); q.click('[data-cat="naka"]'); q.card('フロント'); ok(!has().length, 'おふろ場には、フロントを置けない'); q.card('ロッカー'); ok(has('rokka').length === 1, 'おふろ場に、ロッカーを置ける'); q.click('[data-act="done"]');
  // こわれた値は、読みこまないか、直して読む
  inn([shi('nazo', 1, 1, 3, 3), shi('uke', 1, 1, 99, 3), shi('toString', 5, 5, 3, 3)]); ok(has().length === 1 && has()[0].w === 3, '知らない種類は読みこまない');
  // お客さん: くつ箱 → フロント → ロッカー → 湯 → ロッカー → ドライヤー。男湯と女湯は、近い方のロッカーを使う
  const follow = (objs, sec = 500, wx = 'sun', gw = 26, gd = 20) => { inn(objs, wx, gw, gd); const ord = new Map(), still = new Map(); let stop = 0, over = 0, through = 0, left = 0, wrong = 0, seen = new Set(); for (let i = 0; i < sec * 20; i++) { g.step(.05); const N = g.nav(); for (const e of g.guests) { const key = e.x.toFixed(2) + e.y.toFixed(2) + e.st, l = still.get(e), x = Math.floor(e.x), y = Math.floor(e.y); if (!l || l[0] !== key) still.set(e, [key, i]); else if (i - l[1] > 900) stop++; if (e.over) over++; if (!e.at && !e.over && x >= 0 && y >= 0 && x < gw && y < gd && N.blk[y * gw + x]) through++; const u = e.at && (e.at.k || e.at.t); if (u) { const w = N.tie.get(e.at)?.who, m = g.whose(e); if (w && m && w !== m) wrong++; const a = ord.get(e) || ord.set(e, []).get(e); if (a.at(-1) !== u) a.push(u); } } for (const e of seen) if (!g.guests.includes(e)) left++; seen = new Set(g.guests); } g.render(); return { ord: [...ord.values()].map(a => a.join('>')), stop, over, through, left, wrong }; };
  const furo = (x, who) => [{ t: 'room', x, y: 1, w: 7, d: 6, r: 0, c: 0, wall: 0, f: 't', ...(who ? { who } : {}) }, { t: 'bath', x: x + 1, y: 1, w: 4, d: 3, r: 0, c: 0, rim: 'hinoki', round: 0 }], fine = r => !r.stop && !r.over && !r.through && !r.wrong && r.left > 3;
  const a = follow([...ring(0, 0, 24, 16, '12,16'), ...furo(1), shi('rokka', 1, 9, 5, 4), shi('uke', 10, 1, 6, 4), shi('kutsu', 14, 13, 3, 2), shi('kami', 8, 7, 4, 3)]); ok(fine(a) && a.ord.some(l => /^kutsu>uke>rokka>bath>rokka>kami/.test(l)) && a.ord.some(l => /kutsu$/.test(l)), '来てから帰るまで、じゅんに使う(帰った人 ' + a.left + ')');
  const b = follow([...ring(0, 0, 24, 16, '12,16'), ...furo(1, 1), ...furo(16, 2), shi('rokka', 1, 9, 5, 4), shi('rokka', 18, 9, 5, 4)]); ok(fine(b) && [...g.nav().tie.values()].map(R => R.who).sort().join() === '1,2' && b.ord.filter(l => /rokka>bath>rokka/.test(l)).length > 3, '男湯と女湯で、ロッカーが分かれる'); ok(has('rokka').map(e => e.whose).join() === '1,2', 'ゆかのふちの色も分かれる');
  const c = follow([...ring(0, 0, 14, 12, '7,12'), { t: 'bath', x: 1, y: 1, w: 5, d: 4, r: 0, c: 0, rim: 'hinoki', round: 0 }, shi('rokka', 8, 1, 5, 4)], 300); ok(fine(c) && c.ord.some(l => /rokka>bath>rokka/.test(l)), '部屋のかべの中の湯ぶねでも、ロッカーで着がえる');
  const d = follow([...ring(0, 0, 14, 12, '7,12'), shi('uke', 1, 1, 10, 10, 2), shi('kutsu', 11, 1, 2, 10, 1)], 300, 'sun', 20, 18); ok(fine(d), 'いっぱいにつめても、止まる人はいない');
  const e = follow([...ring(0, 0, 14, 12, '7,12'), ...[6, 7, 8].map(x => ({ t: 'iwa', x, y: 11, r: 0, c: 0 })), shi('rokka', 1, 1, 6, 4), { t: 'bath', x: 16, y: 4, w: 3, d: 4, r: 0, c: 0, rim: 'rock', round: 0 }], 200, 'sun', 20, 18); ok(!e.stop && !e.over && e.ord.every(l => !l.includes('rokka')) && e.left > 1, '戸の前がふさがっていたら、とばす');
  const f = follow([...ring(0, 0, 15, 12, '7,12'), ...[0, 1, 2, 3].map(r => shi('rokka', 1 + r % 2 * 7, 1 + (r >> 1) * 5, r % 2 ? 4 : 5, r % 2 ? 5 : 4, r))], 300, 'blizz', 20, 18); ok(fine({ ...f, left: 9 }) && f.ord.length > 2, 'ふぶきの日も、4つの向きのロッカーが使える');
  // ゲーム場、休けい所、まんが部屋、食事の部屋、売店: お客さんが来て、しぐさをする
  const asobi = ['geemu', 'yasumi', 'manga', 'shokuji', 'baiten']; ok(asobi.every(k => g.SHI[k]?.name.length <= 6) && new Set(KS.map(k => g.SHI[k].name)).size === KS.length, '設備の名前は6文字まで、同じ名前はない');
  const tall = follow([...ring(0, 0, 24, 18, '12,18'), shi('geemu', 1, 1, 6, 6), shi('yasumi', 8, 1, 7, 6), shi('manga', 16, 1, 7, 7), shi('shokuji', 1, 8, 7, 6), shi('baiten', 16, 9, 6, 5)], 600, 'sun', 26, 22); ok(fine(tall) && asobi.every(k => tall.ord.some(l => l.includes(k))), 'あそぶ、休む、読む、食べる、買う 所を、みんなが使う');
  const pose = new Set(), want = ['asobu', 'utsu', 'ne', 'neyomu', 'yomu', 'yomus', 'tabe']; let bagged = 0; for (let i = 0; i < 90000 && !(bagged && want.every(p => pose.has(p))); i++) { g.step(.1); for (const e of g.guests) { if (e.at && e.st === 'stay' && e.at.t === 'shi') pose.add(g.shiSeats(e.at)[e.spot].pose); if (e.bag) bagged++; } if (i % 200 === 0) g.render(); } g.render(); ok(want.every(p => pose.has(p)) && bagged, 'ねころぶ、読む、食べる、ねらう しぐさが出る ' + [...pose].join());
  for (const r of [1, 2, 3]) { const t = follow([...ring(0, 0, 24, 18, '12,18'), ...asobi.map((k, i) => { const z = r % 2 ? [5, 7] : [7, 5]; return shi(k, 1 + i % 3 * 8, 1 + (i / 3 | 0) * 9, ...z, r); })], 200, 'snow', 26, 22); ok(!t.stop && !t.over && !t.through && t.ord.length > 3, '向き ' + r + ' でも、使える'); }
  // せまいおふろ場では、戸をふさがない広さで置く。置けたら、教える絵は消える
  inn([{ t: 'room', x: 2, y: 2, w: 6, d: 6, r: 0, c: 0, wall: 0, f: 't' }, { t: 'bath', x: 3, y: 2, w: 4, d: 3, r: 0, c: 0, rim: 'hinoki', round: 0 }]); q.click('[data-cat="naka"]'); q.card('フロント'); ok(g.away, '教える絵が出る'); q.card('ロッカー'); { const o = has('rokka')[0], N = g.nav(), door = g.S.objs.find(e => e.t === 'room'); ok(o && !g.away, '置けたら、絵は消える'); const blk = new Set(g.shiBlk(o).map(([x, y]) => (o.x + x - o.x) + ',' + y)); ok(g.sits(o, g.S.objs) && N.blk && door && blk.size > 0 && o.w * o.d < 16, 'せまい所では、小さく置く ' + o.w + '×' + o.d); }
  ok(!q.errors.length, '設備で、エラーが出ない');
}

// 屋根つきの湯: カードでも、ほかの湯ぶねの「屋根」でも作れる。雨や雪がかからず、あらしの日も入れる
{
  const q = start(), g = q.game; g.loadInn({ gw: 16, gd: 16, floor: 's'.repeat(256), objs: [] }); q.card('屋根つきの湯'); const o = g.sel; ok(o.t === 'bath' && o.ya === 1, 'カードで置ける'); q.drag(q.at(o.x + o.w, o.y + o.d), q.at(o.x + o.w + 2, o.y + o.d + 1)); ok(o.w === 6 && o.ya === 1, '屋根ごと広がる'); q.click('[data-act="turn"]'); q.click('[data-act="turn"]'); ok(o.w === 6 && o.ya === 1, '回しても屋根が残る'); q.click('[data-act="done"]'); q.card('ひのき'); ok(!g.sel.ya, 'ふつうの湯ぶねには、屋根がつかない'); const p = g.sel; q.click('[data-part="ya"]'); q.click('[data-v="1"]'); ok(p.ya === 1, 'あとから屋根をつけられる'); q.click('[data-v="0"]'); ok(!('ya' in JSON.parse(g.snap())[1].find(e => e.rim === 'hinoki')), '屋根がないときは、保存に書かない'); q.click('[data-act="done"]');
  await wait(30); const z = start({ saved: q.saved() }); ok(z.game.S.objs.filter(e => e.ya === 1).length === 1 && z.game.S.objs.length === 2 && !q.errors.length, '開き直しても残る');
  const inn = (ya, wx, room) => { const v = start(), h = v.game; h.loadInn({ gw: 14, gd: 12, wx, floor: 's'.repeat(168), objs: [...(room ? [{ t: 'room', x: 2, y: 1, w: 10, d: 8, r: 0, c: 0, wall: 1, f: 't' }] : []), { t: 'bath', x: 4, y: 3, w: 5, d: 4, r: 0, c: 0, rim: 'granite', round: 0, ...(ya ? { ya: 1 } : {}) }] }); return v; };
  const bathers = v => { let n = 0; for (let i = 0; i < 240; i++) { v.run(.5); n = Math.max(n, v.game.guests.filter(e => e.at?.t === 'bath' && e.st === 'stay').length); } return n; }; ok(bathers(inn(1, 'blizz')) > 0 && bathers(inn(0, 'blizz')) === 0, 'ふぶきの日は、屋根つきの湯にだけ入る');
  const rim = v => { v.game.guests.length = 0; v.game.render(); const d = v.$('cv').getContext('2d').getImageData(0, 0, 2360, 1200).data, [x, y] = v.at(6.5, 6.8, 6); let l = 0; for (let a = -20; a < 20; a++) { const n = (Math.round(y * 2) * 2360 + Math.round(x * 2) + a) * 4; l += d[n] + d[n + 1] + d[n + 2]; } return l; }, same = (a, b) => Math.abs(rim(inn(a, 'sun')) - rim(inn(b, 'snow'))) < 600; ok(same(1, 1) && !same(0, 0), '屋根の下のふちには、雪がつもらない');
  const r = inn(1, 'sun', 1); r.hold(r.at(6.5, 5)); ok(r.game.sel.t === 'bath' && !r.win.document.querySelector('[data-part="ya"]'), 'おふろ場の中では、屋根をかかない');
}

// ベンチ: 小さくて、回せて、お客さんがすわる。雨のときはすわらない
{
  const q = start(), g = q.game; g.loadInn({ gw: 12, gd: 12, floor: 's'.repeat(144), objs: [{ t: 'bath', x: 7, y: 7, w: 3, d: 3, r: 0, c: 0, rim: 'hinoki', round: 0 }] }); q.click('[data-cat="set"]'); q.card('ベンチ'); const o = g.sel, [w, d] = g.dimOf(o); q.click('[data-act="turn"]'); ok(o.t === 'bench' && w === 2 && d === 1 && g.dimOf(o).join() === '1,2', 'ベンチは2×1マスで、回せる'); q.click('[data-part="c"]'); q.click('[data-v="2"]'); q.click('[data-act="done"]');
  let sat = 0; for (let i = 0; i < 900 && !sat; i++) { q.run(.5); sat = g.guests.some(e => e.at === o && e.st === 'stay'); } g.render(); ok(sat && !q.errors.length, 'お客さんがベンチにすわる'); q.click('#wx'); q.click('[data-wx="rain"]'); q.run(4); let wet = 0; for (let i = 0; i < 60; i++) { q.run(1); wet += g.guests.some(e => e.at === o); } ok(!wet, '雨の日は、外のベンチにすわらない'); await wait(30);
  const z = start({ saved: q.saved() }); ok(z.game.S.objs.some(e => e.t === 'bench' && e.c === 2 && e.r === o.r), '開き直しても、材料と向きが残る');
  const v = start(), old = [0, 1, 2].flatMap(c => [0, 1, 2, 3].map(r => ({ t: 'bench', x: 1 + r * 3, y: 1 + c * 4, r, c }))); v.game.loadInn({ gw: 14, gd: 14, floor: 's'.repeat(196), objs: old }); v.game.render(); ok(v.game.S.objs.map(e => [e.x, e.y, e.r, e.c].join()).join(' ') === old.map(e => [e.x, e.y, e.r, e.c].join()).join(' ') && !v.errors.length, '前に置いたベンチは、同じ場所で新しい形になる');
}

// お客さん: 形のちがう人が来て、宿にある物に合わせて動く
{
  const q = start(), g = q.game, bath = (x, y) => ({ t: 'bath', x, y, w: 6, d: 5, r: 0, c: 0, rim: 'hinoki', round: 0 }), shape = (k, kid) => { const s = g.person({ kind: k, v: 0, kid }, 'own', 'walk', 0, false); return [...s.dx].map((x, i) => x + ',' + s.dy[i]).sort().join(' '); };
  const come = g.KINDS.filter(k => k.id !== 'staff' && !k.bu); ok(new Set(come.map((k, i) => shape(i, !!k.kid))).size === come.length && come.length >= 12, 'お客さんの形が、ぜんぶちがう ' + come.length + '種類');
  ok(g.KINDS.every((k, i) => { if (k.bu) return true; const s = g.person({ kind: i, v: 0, kid: !!k.kid }, 'own', 'bath'); return [...s.c].every(c => c < 22) && s.H === 10; }), '湯の中では、だれでも顔だけ');
  const objs = [bath(0, 0), bath(8, 0), { t: 'dana', x: 15, y: 0, r: 0, c: 0 }, { t: 'sakura', x: 2, y: 8, r: 0, c: 0 }, { t: 'momiji', x: 5, y: 8, r: 0, c: 0 }, { t: 'house', x: 10, y: 8, w: 4, d: 3, r: 0, c: 0, st: 'miyage', fl: 1, roof: 0 }, { t: 'house', x: 1, y: 12, w: 4, d: 3, r: 0, c: 0, st: 'sauna', fl: 1, roof: 0 }]; g.loadInn({ gw: 20, gd: 20, floor: 's'.repeat(400), objs });
  const seen = new Set(), did = new Set(), most = []; for (let i = 0; i < 2400; i++) { q.run(.25); if (i % 40 === 0) g.render(); for (const e of g.guests) { seen.add(e.kind); if (e.act) did.add(e.act.k); if (e.shot && e.at) did.add('shashin'); if (e.bag) did.add('omiyage'); } most.push(g.guests.length); if (i === 1600) q.toki('yoru'); }
  ok(seen.size >= come.length - 1, '10分で、ほとんどの種類が来る ' + seen.size); ok(['gyunyu', 'uchiwa', 'nobi', 'teofuru', 'shashin', 'omiyage', 'sora'].every(k => did.has(k)), '宿の物に合ったしぐさをする ' + [...did].join(' ')); ok(Math.max(...most) <= 36 && !q.errors.length, '36人まで'); const sp = g.guests.map(e => e.sp); ok(new Set(sp).size === sp.length, '歩く速さが、みんな少しちがう');
}

// 戦国武将: 露天風呂があって、お客さんが15人からになると、たまに馬で来る
{
  const q = start(), g = q.game, objs = [{ t: 'house', x: 4, y: 18, w: 5, d: 4, r: 1, c: 0, st: 'main', fl: 2, roof: 0 }, { t: 'bath', x: 9, y: 3, w: 6, d: 5, r: 0, c: 0, rim: 'rock', round: 1 }, { t: 'bath', x: 16, y: 4, w: 5, d: 4, r: 0, c: 0, rim: 'hinoki', round: 0 }, { t: 'bath', x: 2, y: 4, w: 5, d: 4, r: 0, c: 0, rim: 'rock', round: 1 }, ...[7, 10, 13].map(x => ({ t: 'bench', x, y: 13, r: 0, c: 0 })), { t: 'gyu', x: 4, y: 13, r: 0, c: 0 }, { t: 'mochi', x: 15, y: 14, r: 0, c: 0 }, { t: 'mochi', x: 18, y: 14, r: 0, c: 2 }, { t: 'kasa', x: 14, y: 19, r: 0, c: 0 }, { t: 'kasa', x: 18, y: 19, r: 0, c: 0 }], floor = [...'g'.repeat(576)].map((c, i) => [10, 11, 12].includes(i % 24) && i >= 216 || (i / 24 | 0) === 16 ? 's' : c).join(''), inn = { gw: 24, gd: 24, floor, objs, wx: 'sun', toki: 'hiru' };
  const load = (h, d) => { h.game.loadInn({ ...inn, ...d }); }, go = (h, s, f) => { for (let i = 0; i < s * 10; i++) { h.game.step(.1); if (f && f(h.game.buNow())) return true; } return false; }, plain = h => h.game.guests.filter(e => !h.game.isBu(e)).length;
  ok(g.BUSHO.every(b => b.star === (b.kome >= 200 ? 3 : b.kome >= 60 ? 2 : 1) && b.say.length >= 4 && b.say.every(t => t.length <= 13)), '武将の★は石高で決まり、ことばは短い');
  const pic = (m, p) => new Set(g.BUSHO.map((b, i) => { const s = g.person({ kind: g.KINDS.length - g.BUSHO.length + i, v: 0, uma: m === 'own' && p === 'uma' ? 1 : 0 }, m, p, 0, false); return [...s.dx].map((x, j) => x + ',' + s.dy[j] + ',' + s.c[j]).sort().join(' '); })).size; ok(pic('own', 'uma') === g.BUSHO.length && pic('own', 'walk') === g.BUSHO.length && pic('yu', 'walk') === g.BUSHO.length, '武将の形は、よろいでもゆかたでも、ひとりずつちがう');
  load(q); const s0 = g.snap(); let least = 99; ok(go(q, 400, b => { if (b) least = plain(q); return b; }) && least >= 15, '15人からになると、武将が来る ' + least); const b = g.buNow(); g.render(); ok(b.uma === 1 && b.path.length >= 3 && !q.$('kita').hidden && q.$('kita').textContent.includes('が来た'), '馬に乗って、外の道から来て、画面で知らせる'); ok(q.$('kita').querySelector('i').textContent.length === g.KINDS[b.kind].bu.star, '知らせに★が出る');
  const v0 = [g.view.x, g.view.y]; g.view.x += 900; q.click('#kita'); q.run(2); const p = g.P(b.x, b.y); ok(q.$('kita').hidden && p[0] > 200 && p[0] < 1000 && Math.abs(g.view.x - v0[0] - 900) > 50, 'おすと、その人の所へ画面が動く');
  ok(go(q, 20, b => !b.uma) && g.umaAt().length === 1, '入口の前で馬からおりて、馬は待つ'); ok(new Set(g.guests.filter(e => e.odo).map(e => e.odo)).size >= 1, '近くの人がおどろく'); go(q, 3); const u = g.umaAt()[0]; ok(u.y > g.GD && !u.go, '馬は庭の外で待つ'); g.render(); g.mawasu(); go(q, 1); const w = g.umaAt()[0]; g.render(); ok(w && (w.x < 0 || w.y < 0 || w.x > g.GW || w.y > g.GD) && !q.errors.length, '向きをまわしても、馬は入口のそばの外にいる'); g.mawasu(); g.mawasu(); g.mawasu();
  ok(go(q, 120, b => b.yu) , '本館で、ゆかたに着がえる'); let bath = false, two = false, most = 0; const end = go(q, 900, b => { if (b?.at?.t === 'bath') bath = true; two ||= g.guests.filter(g.isBu).length > 1; most = Math.max(most, plain(q)); return b?.bye && !b.yu && b.uma === 2; }); ok(bath && end && !two && !g.umaAt().length, '湯に入って、よろいにもどり、また馬に乗って帰る。来るのは1人ずつ'); ok(go(q, 60, b => !b) && most <= 36 && g.snap() === s0 && !q.errors.length && !q.leaks().length, '帰ると、いなくなる。宿のほぞんは変わらない'); ok(!go(q, 150, b => b), '帰ったあと、すぐには次が来ない');
  const no = start(); load(no, { objs: objs.filter(o => o.t !== 'bath') }); ok(!go(no, 500, b => b), '露天風呂がないと、武将は来ない'); load(no, { objs: objs.slice(0, 2) }); ok(!go(no, 500, b => b) && plain(no) < 15, '15人より少ないと、武将は来ない'); load(no, { wx: 'thunder' }); ok(!go(no, 400, b => b), '雷雨の日は来ない');
  const nh = start(); load(nh, { objs: objs.slice(1).concat({ t: 'house', x: 16, y: 9, w: 4, d: 3, r: 0, c: 1, st: 'kyaku', fl: 2, roof: 2 }, { t: 'house', x: 1, y: 19, w: 4, d: 3, r: 0, c: 1, st: 'kyaku', fl: 2, roof: 2 }, { t: 'dana', x: 22, y: 12, r: 0, c: 0 }, { t: 'kasa', x: 14, y: 22, r: 0, c: 0 }, { t: 'kasa', x: 18, y: 22, r: 0, c: 0 }) }); ok(go(nh, 500, b => b), '本館がなくても来る ' + nh.game.nav().want); let ch = false; go(nh, 700, b => { ch ||= b?.yu; return !b; }); ok(!ch && !nh.game.buNow() && !nh.errors.length, '本館がないと、着がえずに回って帰る');
  const rm = start(); load(rm); go(rm, 400, b => b); go(rm, 60); for (const o of rm.game.S.objs.filter(o => o.t === 'bath')) rm.game.S.objs.splice(rm.game.S.objs.indexOf(o), 1); rm.game.changed(); ok(go(rm, 500, b => !b) && !rm.game.umaAt().length && !rm.errors.length && !go(rm, 400, b => b), 'とちゅうで露天風呂がなくなっても、馬で帰って、そのあとは来ない');
  load(rm); go(rm, 400, b => b); go(rm, 10); load(rm); rm.game.step(.1); rm.game.render(); ok(!rm.game.buNow() && !rm.game.umaAt().length && rm.$('kita').hidden, '宿を開き直すと、武将も馬も知らせもない');
  const low = Math.min(...g.BUSHO.map(b => b.star)), rate = n => { const c = [0, 0, 0]; g.bu.matsu = [0, 0, 0]; for (let i = 0; i < 4000; i++) c[g.buPick(n).star - 1]++; return c.map(v => v / 4000); }, a = rate(15), m = rate(25), z = rate(30), y = rate(36); ok(a[low - 1] === 1 && m[2] === 0 && (low > 1 || m[1] > .1 && y[1] > m[1]) && z[2] > .05 && y[2] > z[2] && y[2] < .5, '★の多い武将は、お客さんが多いほど来やすい ' + [a, m, z, y].map(c => c.map(v => Math.round(v * 100)).join('/')).join(' '));
}

// 湯上がりの物と、かざり: 置けて、回せて、お客さんが使う
{
  const NEW = ['gyu', 'fan', 'momi', 'pon', 'koi', 'tanu', 'kao', 'rin', 'mizu', 'jihan'], q = start(), g = q.game, bath = (x, y) => ({ t: 'bath', x, y, w: 8, d: 4, r: 0, c: 0, rim: 'hinoki', round: 0 });
  const TABS = [['room', 'おふろ場', '木の内湯 タイルの内湯 山の絵の内湯 まどの内湯 着がえだな あらい場 かけ湯'], ['set', '休む・遊ぶ', '持ち帰りの店 かさの休み台 ベンチ マッサージ せんぷうき 牛にゅう台 水飲み台 自はん機 ピンポン台'], ['kaza', 'かざり', '灯ろう ちょうちん ふうりん たぬき 顔出しパネル'], ['niwa', '庭', 'さくら もみじ 松 竹 つつじ 庭石 こいの池 ししおどし 灯ろうの庭']], names = () => [...q.win.document.querySelectorAll('#cards .b')].map(b => b.getAttribute('aria-label'));
  for (const [cat, n, l] of TABS) { const tab = q.win.document.querySelector(`[data-cat="${cat}"]`); q.click(`[data-cat="${cat}"]`); ok(tab.textContent === n && names().join(' ') === l, 'カードのならび ' + n); ok(names().every(e => e.length <= 6), '名前は6文字まで'); }
  // どの品物も、ちょうど1つのタブにある
  { const all = ['bath', 'room', 'house', 'kabe', 'naka', 'set', 'kaza', 'niwa', 'floor'].flatMap(c => { q.click(`[data-cat="${c}"]`); return c === 'floor' ? [] : names(); }), lost = Object.keys(g.ITEMS).filter(t => all.filter(n => n === g.ITEMS[t].name).length !== 1 && !['bath', 'room', 'house', 'kabe'].includes(t)); ok(!lost.length && new Set(all).size === all.length, 'どの品物も、1つのタブだけにある ' + lost); }
  const pos = [[1, 6], [5, 6], [8, 6], [12, 6], [1, 11], [6, 11], [9, 11], [13, 11], [15, 14], [2, 14]], used = new Set(); let pair = 0;
  for (const r of [0, 1, 2, 3]) {
    g.loadInn({ gw: 18, gd: 16, floor: 's'.repeat(288), objs: [bath(0, 0), bath(9, 0), ...NEW.map((t, i) => ({ t, x: pos[i][0], y: pos[i][1], r, c: 0 }))] }); ok(g.S.objs.length === 12, 'ぜんぶ置ける ' + r);
    for (let i = 0; i < 1600 && !(i > 300 && used.size === 10 * (r + 1) && pair > r); i++) { q.run(.5); if (i % 25 === 0) g.render(); const l = g.guests.filter(e => e.at && e.st === 'stay'); for (const e of l) if (NEW.includes(e.at.t)) used.add(e.at.t + r); if (l.filter(e => e.at.t === 'pon').length > 1) pair = r + 1; }
  }
  ok(used.size === 40, '10こぜんぶ、どの向きでもお客さんが使う ' + used.size); ok(pair === 4, 'ピンポンは2人で打ち合う'); for (const w of ['rain', 'thunder', 'snow', 'blizz', 'cloud', 'sun']) { q.click('#wx'); q.click(`[data-wx="${w}"]`); q.run(6); g.render(); } q.toki('yoru'); q.run(3); g.render(); ok(!q.errors.length, '昼も夜も、どの天気でも動く');
  // 1つずつ置いて、回して、もどして、開き直す
  const y = start(), h = y.game; h.loadInn({ gw: 18, gd: 16, floor: 's'.repeat(288), objs: [] }); for (const t of NEW) { y.click(`[data-cat="${['gyu', 'fan', 'momi', 'pon', 'mizu', 'jihan'].includes(t) ? 'set' : t === 'koi' ? 'niwa' : 'kaza'}"]`); y.card({ gyu: '牛にゅう台', fan: 'せんぷうき', momi: 'マッサージ', pon: 'ピンポン台', koi: 'こいの池', tanu: 'たぬき', kao: '顔出しパネル', rin: 'ふうりん', mizu: '水飲み台', jihan: '自はん機' }[t]); y.click('[data-act="turn"]'); y.click('[data-act="done"]'); }
  const list = z => z.game.S.objs.map(e => [e.t, e.x, e.y, e.r, e.c].join()).sort().join(' '); ok(NEW.every(t => h.S.objs.some(e => e.t === t && e.r === 3)), '1つずつ置いて回せる'); y.click('#undo'); y.click('#redo'); const now = list(y); await wait(30); y.run(1); ok(list(start({ saved: y.saved() })) === now, '開き直しても残る'); ok(!y.errors.length, 'まちがいが出ない');
}

// 湯ぶねの欄は、横長のiPadではぜんぶ見える。入らない幅では、はしの1まいを半分だけ見せる
for (const [w, all] of [[1366, 1], [1180, 0], [1133, 0], [1024, 0], [820, 0], [744, 0], [390, 0]]) { const q = start({ w, h: 700 }), n = q.$('cards').children.length, one = parseInt(q.$('cards').style.getPropertyValue('--cw')) + 8, cut = (w - 16) / one % 1; ok(n === 14 && one >= 88 && (all ? n * one <= w - 16 : n * one > w && cut > .35 && cut < .75), `湯ぶねの欄 ${w} ` + (all ? 'ぜんぶ見える' : '続きが見える')); }

// お客さんの道順: 本館 → 着がえだな → 内湯 → もう1つの出口から外の湯 → 元の服で帰る
{
  const h = { t: 'house', st: 'main', x: 0, y: 11, w: 4, d: 3, r: 1, fl: 2, roof: 0, c: 0 }, room = { t: 'room', x: 3, y: 0, w: 8, d: 8, r: 0, c: 1, wall: 2, f: 't', d2: 1 }, dana = { t: 'dana', x: 3, y: 6, r: 1, c: 0 }, arai = { t: 'arai', x: 3, y: 2, r: 1, c: 0 }, yu = { t: 'bath', x: 5, y: 0, w: 5, d: 3, r: 0, c: 0, rim: 'hinoki', round: 0 }, rock = { t: 'bath', x: 12, y: 1, w: 5, d: 5, r: 0, c: 0, rim: 'rock', round: 1 }, iwa = (x, y) => ({ t: 'iwa', x, y, r: 0, c: 0 });
  const watch = (objs, sec, gw = 18, gd = 15, wx = 'sun') => {
    const q = start(), g = q.game; g.loadInn({ gw, gd, wx, floor: 's'.repeat(gw * gd), objs }); const seen = new Map(), done = []; let most = 0, talk = 0, bare = 0, still = 0;
    for (let i = 0; i < sec * 20; i++) { g.step(.05); most = Math.max(most, g.guests.length); for (const e of g.guests) { const l = seen.get(e) || { way: [] }; seen.set(e, l); if (e.sayT > 0) talk++; const o = e.at, k = o && e.st === 'stay' ? o.st || (o.t === 'bath' ? o.rim : o.t) : ''; if (k && l.last !== o) { l.way.push(k); l.last = o; if (k === 'hinoki' && !e.tw) bare++; } l.yu = !!(e.yu || e.tw); const p = e.x + ',' + e.y; if (p === l.p) { if (i - l.i === 900) still++; } else { l.p = p; l.i = i; } } for (const [e, l] of seen) if (!g.guests.includes(e)) { seen.delete(e); done.push(l); } }
    g.render(); ok(!q.errors.length && !still && !done.some(l => l.yu), 'だれも止まらず、元の服で帰る ' + q.errors.slice(0, 1)); return { done, most, talk, bare, ways: done.map(l => l.way.join()) };
  };
  const all = watch([h, room, dana, arai, yu, rock], 500); ok(all.done.length > 8 && all.ways.filter(w => w.startsWith('main')).length > all.ways.length * .6, '先に本館へ行く'); ok(!all.bare, '内湯に入る前に、かならず着がえだなに寄る'); ok(all.ways.some(w => /main,(?:.*,)?dana,arai,hinoki,rock,dana/.test(w)), '本館 → 着がえだな → 内湯 → 外の湯'); ok(!all.talk, 'さわらないのに、ふきだしを出さない');
  ok(watch([room, dana, arai, yu, rock], 300).ways.some(w => /dana,arai,hinoki,rock/.test(w)), '本館がなくても回る'); ok(watch([h, room, arai, yu, rock], 300).ways.some(w => w.includes('rock')), '着がえだながなくても回る'); ok(watch([h], 200, 10, 14).ways.every(w => /^main/.test(w)), '本館だけの宿'); ok(watch([rock], 200).ways.every(w => /^rock/.test(w)), '外の湯だけの宿');
  ok(watch([h, room, dana, arai, yu, rock, iwa(6, 8), iwa(7, 8)], 300).ways.some(w => w.includes('hinoki')), '入口がふさがっていたら、もう1つの出口から入る'); ok(watch([h, room, dana, arai, yu, rock, iwa(11, 3), iwa(11, 4)], 300).ways.some(w => w.includes('hinoki')), '出口がふさがっていても回る'); ok(watch([h, room, dana, arai, yu, rock], 300, 18, 15, 'blizz').ways.every(w => !w.includes('rock')), 'ふぶきの日は、外の湯をとばす');
  const kyaku = { t: 'house', st: 'kyaku', x: 0, y: 8, w: 6, d: 6, r: 0, fl: 2, roof: 0, c: 1 }, many = watch([{ ...h, x: 0, y: 15, w: 3 }, kyaku, { ...kyaku, x: 6 }, { ...kyaku, x: 12 }, { ...kyaku, x: 18 }, room, dana, arai, yu, { ...rock, w: 9, d: 7, y: 0 }, { ...rock, x: 5, y: 15, w: 9, d: 8 }, { ...rock, x: 15, y: 15, w: 9, d: 8 }], 300, 24, 24); ok(many.most >= 33 && many.done.length > 5, 'こんでいても流れる ' + many.most);
  const q = start(), g = q.game, one = { ...room }; delete one.d2; g.loadInn({ gw: 18, gd: 15, floor: 's'.repeat(270), objs: [one, yu] }); q.toki('yoru'); ok(!q.saved().includes('d2'), '出口が1つの部屋は、前と同じ形でほぞんする'); g.pick(g.S.objs[0]); q.click('[data-part="d2"]'); q.click('[data-v="3"]'); ok(g.S.objs[0].d2 === 1, 'ボタンで出口がふえる'); const back = start({ saved: q.saved() }).game; ok(back.S.objs[0].d2 === 1 && back.S.objs.length === 2, '出口もほぞんする'); q.click('#undo'); ok(!g.S.objs[0].d2, 'もどせる'); g.loadInn({ gw: 18, gd: 15, floor: 's'.repeat(270), objs: [{ ...room, d2: 9 }] }); ok(g.S.objs.length === 1 && !g.S.objs[0].d2, '知らない値はとばす');
}

// 庭は 36×36 まで広がる。見えている所だけをかくので、動かした先の絵も、ぜんぶかいた時と同じ
{
  const q = start({ w: 1180, h: 820 }), g = q.game; g.loadInn({ gw: 36, gd: 36, floor: 'g'.repeat(1296), objs: [{ t: 'room', x: 1, y: 1, w: 30, d: 8, r: 0, c: 0, wall: 1, f: 't' }, { t: 'bath', x: 28, y: 26, w: 6, d: 5, r: 0, c: 0, rim: 'rock', round: 1 }, { t: 'cho', x: 26, y: 26, r: 0, c: 0 }, { t: 'pon', x: 2, y: 30, r: 0, c: 0 }] }); ok(g.GW === 36 && g.S.objs.length === 4 && g.S.objs[0].w <= 24, '36×36 の庭が開く。おふろ場は24マスまで');
  q.click('#gsize2'); q.click('[data-g="w"][data-v="1"]'); ok(g.GW === 36, 'それより大きくはならない'); q.click('[data-g="w"][data-v="-1"]'); ok(g.GW === 35, '1マスずつせまくできる'); q.click('#gdone'); q.click('#undo'); ok(g.GW === 36, 'もどせる');
  const shot = () => { g.render(); return q.$('cv').getContext('2d').getImageData(0, 0, 2360, 1640).data; }, same = (a, b) => { for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) return false; return true; }; let good = 0;
  for (const [t, h] of [['hiru'], ['auto', 215], ['yoru']]) { q.toki(t); if (h) g.hour = h; q.run(.05); g.guests.length = 0; for (const [k, x, y] of [[1, 18, 18], [2, 30, 29], [3, 3, 31], [2, 8, 4]]) { g.view.k = k; const [a, b] = q.at(x, y); g.view.x += 590 - a; g.view.y += 400 - b; const one = shot(); g.changed(); g.guests.length = 0; if (same(one, shot())) good++; } } ok(good === 12, '動かした先の絵が、かき直した絵と同じ ' + good);
  await wait(30); const z = start({ saved: q.saved() }); ok(z.game.GW === 36 && z.game.S.objs.length === 4, '広い庭も、開き直して残る'); ok(!q.errors.length && !z.errors.length, 'まちがいなし');
}
// スマホ: 小さい画面だけ、下の品物の段をたためて、庭がぜんぶ見える。iPad の画面は変わらない
for (const [w, h] of [[1180, 820], [820, 1180], [1133, 744], [744, 1133], [1024, 690]]) { const q = start({ w, h }), c = q.win.document.body.classList; ok(!c.contains('ph') && !c.contains('yoko') && !q.$('cards').hidden && q.game.view.k >= 1, `iPad ${w}×${h} は今までどおり`); }
for (const [w, h] of [[375, 553], [390, 664], [430, 932], [320, 460], [667, 331], [844, 390], [932, 430]]) {
  const q = start({ w, h }), g = q.game, c = q.win.document.body.classList, tab = k => q.click(`[data-cat="${k}"]`), side = w > h; ok(c.contains('ph') && c.contains('yoko') === side, `スマホ ${w}×${h}`);
  ok(q.$('cards').hidden && q.$('dock').classList.contains('fold'), '品物の段は、はじめはたたんである'); const p = [[0, 0], [g.GW, 0], [g.GW, g.GD], [0, g.GD]].map(e => q.at(...e)); ok(p.every(([x, y]) => x > -45 && x < w + 45 && y > 0 && y < h), '庭がぜんぶ見える');
  tab('set'); ok(!q.$('cards').hidden, '種類をおすと開く'); tab('set'); ok(q.$('cards').hidden, 'もう一度おすとたたむ'); g.loadInn({ gw: 16, gd: 16, floor: 'g'.repeat(256), objs: [] }); g.render(); tab('bath'); q.tap(q.at(8, 8)); ok(q.$('cards').hidden, '庭をおしてもたたむ');
  tab('set'); q.card('ベンチ'); const o = g.sel; ok(o && g.view.k >= 1 && !q.$('panel').hidden, '置くと、指で動かせる大きさになる'); const s = q.at(o.x + 1, o.y + .5), n = [o.x, o.y];
  q.touch('pointerdown', s); q.touch('pointermove', [s[0] - 40, s[1] + 20]); g.frame(50); ok(c.contains('drag'), '動かす間は下の欄をかくす'); q.touch('pointerup', [s[0] - 40, s[1] + 20]); g.frame(100); ok(!c.contains('drag') && (o.x !== n[0] || o.y !== n[1]), 'はなすと置かれて、欄がもどる');
  const x0 = g.view.x, e = q.at(o.x + 1, o.y + .5); q.touch('pointerdown', e); q.touch('pointermove', [4, e[1]]); for (let i = 1; i < 12; i++) g.frame(100 + i * 50); ok(g.view.x > x0 + 20, 'はしまで動かすと、庭の方が動く'); q.touch('pointerup', [4, e[1]]); g.frame(900); q.click('[data-act="done"]'); ok(!q.$('cards').hidden && !g.sel, '決定すると、続けて選べる');
  q.click('#more'); q.click('[data-go="wx"]'); ok(!q.$('menu').open && !q.$('wxpop').hidden, 'メニューから天気'); q.click('[data-wx="snow"]'); q.click('[data-go="night"]'); q.click('[data-toki="yuu"]'); ok(g.S.wx === 'snow' && g.S.toki === 'yuu', 'メニューから時間'); q.click('[data-go="camera"]'); ok(q.$('photo').open, 'メニューから写真'); q.$('photo').close();
  q.turn(h, w); ok(c.contains('yoko') !== side && c.contains('ph'), '向きを変えると、ならべ方も変わる'); q.turn(1180, 820); ok(!c.contains('ph') && !q.$('cards').hidden, '大きい画面では、いつものならべ方'); ok(!q.errors.length, 'まちがいなし');
}
{ // iPad で作ったいちばん広い庭を、スマホで開く
  const pad = start({ w: 1180, h: 820 }), big = { gw: 24, gd: 24, floor: 'g'.repeat(576), objs: [{ t: 'bath', x: 0, y: 0, w: 6, d: 5, r: 0, c: 0, rim: 'rock', round: 1 }, { t: 'kasa', x: 20, y: 21, r: 0, c: 0 }] }; pad.game.loadInn(big); pad.toki('yoru'); const kept = pad.saved(), plain = g => JSON.stringify(g.S.objs.map(({ id, ...o }) => o));
  for (const [w, h] of [[375, 553], [667, 331]]) { const q = start({ w, h, saved: kept }), g = q.game; ok(g.GW === 24 && g.S.objs.length === 2 && plain(g) === plain(pad.game), `iPad の広い庭が、同じまま開く ${w}×${h}`); ok([[0, 0], [24, 0], [24, 24], [0, 24]].map(e => q.at(...e)).every(([x, y]) => x > -45 && x < w + 45 && y > -10 && y < h), '広い庭も、ぜんぶ見える'); g.view.k = 1; g.view.x += w / 2 - q.at(21, 22)[0]; g.view.y += h / 2 - q.at(21, 22)[1]; g.render(); q.hold(q.at(21, 21.6, 6)); ok(g.sel?.t === 'kasa', '大きくすれば、奥の物もおせる'); }
}

// 男湯と女湯: 内湯ののれんを「ゆ・男・女」からえらぶ。お客さんが自分で分かれる。子どもはどちらにも入れる
{
  const room = (x, who) => [{ t: 'room', x, y: 0, w: 7, d: 8, r: 0, c: 1, wall: 1, f: 't', ...(who ? { who } : {}) }, { t: 'dana', x, y: 6, r: 0, c: 0 }, { t: 'bath', x: x + 1, y: 0, w: 5, d: 3, r: 0, c: 0, rim: 'hinoki', round: 0 }], yado = (...objs) => ({ gw: 20, gd: 16, floor: 's'.repeat(320), objs });
  const q = start(), g = q.game; g.loadInn(yado(...room(0))); const o = g.S.objs[0]; g.pick(o); const txt = () => q.$('selName')?.textContent || q.$('panel').textContent + q.$('strip').textContent; q.click('[data-part="who"]'); q.click('[data-v="2"]'); ok(o.who === 2 && o.c === 0, '女をえらぶと、のれんも赤くなる'); ok(JSON.parse(q.saved()) && q.saved().includes('who'), 'ほぞんされる');
  const again = start({ saved: q.saved() }); ok(again.game.S.objs[0].who === 2, '開き直しても女湯のまま'); g.pick(o); q.click('[data-part="who"]'); q.click('[data-v="0"]'); ok(!o.who && !JSON.stringify(JSON.parse(q.saved())).includes('\\"who'), '「ゆ」にもどすと、前と同じ形でほぞんされる');
  const people = (inn, sec) => { const v = start(), all = new Set(); let wrong = 0, bath = new Set(); v.game.loadInn(inn); for (let i = 0; i < sec * 20; i++) { v.game.step(.05); for (const e of v.game.guests) { all.add(e); const w = v.game.whose(e), r = v.game.S.objs.find(b => b.t === 'room' && e.x >= b.x && e.x < b.x + b.w && e.y >= b.y && e.y < b.y + b.d); if (r?.who && w && w !== r.who) wrong++; if (e.st === 'stay' && e.at?.t === 'bath') bath.add(w); } } return { n: all.size, wrong, bath, v }; };
  const two = people(yado(...room(0, 1), ...room(10, 2)), 200); ok(two.wrong === 0 && two.bath.has(1) && two.bath.has(2), '男湯と女湯に、分かれて入る'); const man = people(yado(...room(0, 1), { t: 'kasa', x: 12, y: 8, r: 0, c: 0 }), 300); ok(man.n > 2 && man.wrong === 0 && man.bath.has(1) && !man.bath.has(2), '男湯だけの宿でも、お客さんが来る');
  // はじめて開く宿と「見本から」: 男湯と女湯、その先の外の湯がかべで分かれている
  const f = start({ first: true }), s = f.game.S; ok(s.objs.filter(b => b.t === 'room').map(b => b.who).join() === '1,2' && f.game.GW === 21, 'はじめて開く宿に、男湯と女湯がある'); let mix = 0; const in_ = new Set(); for (let i = 0; i < 6000; i++) { f.game.step(.05); for (const e of f.game.guests) { const w = f.game.whose(e); if (w && e.y < 7 && e.y >= 0) { in_.add(w); if (w !== (e.x < 10.5 ? 1 : 2)) mix++; } } } ok(!mix && in_.size === 2 && !f.errors.length, '外の湯でも、まざらない');
  const sum = f.game.S.objs.length; f.click('#more'); f.click('#newSample'); ok(f.game.S.name === '見本の宿' && f.game.S.objs.length === sum, '「見本から」も同じ宿');
}

{ // たぬきの顔は点でかく。目の光が左右に1つずつ、同じ高さに出る
  const q = start(), g = q.game; g.loadInn({ gw: 8, gd: 8, floor: 's'.repeat(64), objs: [{ t: 'tanu', x: 3, y: 3, r: 0, c: 0 }] }); g.guests.length = 0; g.view.k = 2; g.render(); const [x, y] = q.at(3.5, 3.5, 22), k = g.view.k * 2, d = q.$('cv').getContext('2d').getImageData(0, 0, 2360, 1200).data, dot = (a, b) => { const n = (Math.round(y * 2 + b * k) * 2360 + Math.round(x * 2 + a * k)) * 4; return d[n] + d[n + 1] + d[n + 2]; };
  let hit = 0; for (let b = -8; b < 12; b++) for (let a = -14; a < 4; a++) if (dot(a + .5, b + .5) > 755 && dot(a + 12.5, b + .5) > 755 && dot(a + 1.5, b + .5) < 200 && dot(a + 13.5, b + .5) < 200) hit++; ok(hit > 0, 'たぬきの目が、左右で光る ' + hit);
}

// 時間: 何もしなければ、朝、昼、夕方、夜がゆっくりうつる。えらぶと、その時間でとまる
{
  const yado = x => ({ gw: 16, gd: 16, floor: 'g'.repeat(256), objs: [{ t: 'toro', x: 4, y: 4, r: 0, c: 0 }], ...x }), q = start(), g = q.game; g.loadInn(yado()); ok(g.S.toki === 'auto' && g.S.wx === 'sun', '前からある宿も、時間はおまかせで始まる。天気はそのまま'); g.loadInn(yado({ night: 1 })); ok(g.S.toki === 'auto', '夜にしていた宿も、おまかせ');
  const past = q.$('undo').disabled, before = q.saved(), seen = []; let jump = 0, last = g.light, dark = 0, tick = 0; for (let i = 0; i < g.DAY * 20; i++) { g.step(.05); const l = g.light; jump = Math.max(jump, ...l.map((v, k) => Math.abs(v - last[k]))); last = l; if (seen.at(-1) !== g.tokiNow()) seen.push(g.tokiNow()); dark += l[0] > .5; tick++; if (i % 400 === 0) g.render(); }
  ok(seen.join() === 'hiru,yuu,yoru,asa,hiru', '1日がひとまわりする ' + seen); ok(jump < .06, '急にかわらない ' + jump); ok(dark / tick < .25, '夜は短い ' + (dark / tick).toFixed(2)); ok(q.saved() === before && q.$('undo').disabled === past, '時間がうつっても、ほぞんも「もどす」もかわらない');
  g.hour = 120; g.step(.05); const lum = () => { g.guests.length = 0; g.render(); const d = q.$('cv').getContext('2d').getImageData(0, 0, 2360, 1200).data, [x, y] = q.at(8.5, 8.5); const n = (Math.round(y * 2) * 2360 + Math.round(x * 2)) * 4; return [d[n], d[n + 1], d[n + 2]]; }, a = lum(); let step1 = 0, p = a; g.hour = 238; for (let i = 0; i < 40; i++) g.step(.05); p = lum(); for (let i = 0; i < 300; i++) { for (let k = 0; k < 2; k++) g.step(.05); if (i % 3) continue; const c = lum(); step1 = Math.max(step1, ...c.map((v, k) => Math.abs(v - p[k]))); p = c; } ok(step1 < 40 && p[0] < a[0], '庭の色が、少しずつ夜になる ' + step1);
  q.touch('pointerdown', q.at(8, 8)); const h = g.hour; q.run(3); ok(g.hour === h, '指で動かしている間は、時間が止まる'); q.touch('pointerup', q.at(8, 8)); q.run(1); ok(g.hour > h, 'はなすと進む');
  q.toki('hiru'); q.run(400); ok(g.light[0] === 0 && g.light[1] === 0 && JSON.parse(q.saved()).inns[g.store.cur].toki === 'hiru', '昼にとめると、ずっと昼'); const s2 = start({ saved: q.saved() }); s2.run(300); ok(s2.game.S.toki === 'hiru' && s2.game.light[0] === 0, '開き直しても昼のまま');
  q.toki('yoru'); q.run(2); ok(JSON.parse(q.saved()).inns[g.store.cur].night === 1 && g.light[0] === 1, '夜にとめると、前の版でも夜'); q.toki('auto'); q.run(1); ok(g.light[0] === 1, 'おまかせにもどしても、今の時間から続く'); ok(!('toki' in JSON.parse(q.saved()).inns[g.store.cur]), 'おまかせは、前と同じ形でほぞんする'); q.click('#camera'); ok(q.$('photo').open, '夜の写真'); q.$('photo').close();
  q.click('#house'); q.click('#newEmpty'); ok(g.S.wx === 'auto' && g.S.toki === 'auto' && g.weather === 'sun', '新しい宿は、天気も時間もおまかせ。はじめは晴れ'); q.click('#wx'); q.click('#night'); ok(q.$('wxpop').hidden && !q.$('tokipop').hidden, '天気と時間のまどは、かさならない'); ok(!q.errors.length, 'まちがいなし');
}

{ // 自はん機のまどは、昼より夜の方が、まわりより明るい
  const q = start(), g = q.game; g.loadInn({ gw: 10, gd: 10, toki: 'yoru', floor: 'g'.repeat(100), objs: [{ t: 'jihan', x: 4, y: 4, r: 0, c: 1 }] }); q.run(1); g.guests.length = 0; g.render(); const d = q.$('cv').getContext('2d').getImageData(0, 0, 2360, 1200).data, sum = (x, y, z) => { const [a, b] = q.at(x, y, z), n = (Math.round(b * 2) * 2360 + Math.round(a * 2)) * 4; return d[n] + d[n + 1] + d[n + 2]; };
  let lit = 0; for (let z = 15; z < 29; z++) for (let x = 0; x < 11; x++) lit = Math.max(lit, sum(4.2 + x / 16, 4.8, z)); ok(lit > sum(8.5, 1.5, 0) + 150, '夜に、まどが光る ' + lit); ok(JSON.parse(JSON.stringify(g.S.objs[0])).c === 1, '色をえらべる');
}

// 音楽: さわると始まり、切ると止まり、ほかのアプリに行くと止まる。音の道具は、形だけの物にかえて確かめる
{
  let made = 0, notes = 0, ctx = null; const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime(v) { this.value = v; }, cancelScheduledValues() {} }), node = () => ({ connect: x => x, disconnect() {}, start() { notes++; }, stop() {}, setPeriodicWave() {}, gain: param(), frequency: param(), detune: param(), delayTime: param(), Q: param(), playbackRate: param() });
  class Ears { constructor() { made++; ctx = this; this.state = 'suspended'; this.currentTime = 0; this.sampleRate = 8000; this.destination = {}; } async resume() { this.state = 'running'; } async suspend() { this.state = 'suspended'; } createBuffer(c, n) { const d = new Float32Array(n); return { getChannelData: () => d }; } createPeriodicWave() { return {}; } }
  for (const k of ['createGain', 'createOscillator', 'createBufferSource', 'createBiquadFilter', 'createDelay']) Ears.prototype[k] = node;
  const q = start({ ears: Ears }), tick = async (sec = .4) => { for (let i = 0; i < sec / .2; i++) { if (ctx?.state === 'running') ctx.currentTime += .2; await wait(205); } }, tapIt = () => q.win.dispatchEvent(new q.win.Event('pointerup')), hide = v => { Object.defineProperty(q.win.document, 'hidden', { value: v, configurable: true }); q.win.document.dispatchEvent(new q.win.Event('visibilitychange')); };
  hide(false); await tick(); ok(!made && !notes, 'さわるまでは鳴らない'); const before = q.saved(); tapIt(); await tick(); ok(made === 1 && notes > 5 && ctx.state === 'running', 'さわると始まる ' + notes); hide(true); let n0 = notes; ok(ctx.state === 'suspended', 'ほかのアプリに行くと止まる'); await tick(); ok(notes === n0, 'うらで鳴らさない'); hide(false); await tick(4); ok(ctx.state === 'running' && notes > n0, 'もどると続く');
  q.click('#bgm'); await tick(1); n0 = notes; ok(ctx.state === 'suspended' && q.$('bgm').getAttribute('aria-pressed') === 'false', '切ると止まる'); tapIt(); await tick(.6); ok(notes === n0 && ctx.state === 'suspended', '切ったあとは、さわっても鳴らない'); ok(q.saved() === before, '宿のほぞんは、かわらない'); const kept = q.win.localStorage.getItem('onsen-yado.v2.oto');
  const r = start({ ears: Ears, other: { 'onsen-yado.v2.oto': kept } }); made = 0; for (const e of [r]) Object.defineProperty(e.win.document, 'hidden', { value: false }); r.win.dispatchEvent(new r.win.Event('pointerup')); await wait(250); ok(!made && r.$('bgm').getAttribute('aria-pressed') === 'false', '次に開いても、切ったまま'); r.click('#bgm'); await wait(250); ok(made === 1 && ctx.state === 'running', 'つけると鳴る'); const s = start(); s.click('#bgm'); s.click('#bgm'); s.click('#sound'); ok(![q, r, s].some(e => e.errors.length), '音の出ない機械でも、まちがいなし');
}

// 見る向き: まわしても、宿は同じ。セーブと「もどす」は、いつも向き0の値で、どの向きでも、さわった所に物が置ける
{
  const q = start(), g = q.game, inn = d => ({ name: 'x', gw: 20, gd: 16, floor: Array.from({ length: 320 }, (_, i) => 'gsjtwhr'[(i * 7 + (i / 20 | 0) * 3) % 7]).join(''), objs: JSON.stringify(d) });
  const kabe = []; for (let x = 0; x <= 8; x++) kabe.push([x, 8, 5], [x, 15, x === 4 ? 6 : 5]); for (let y = 9; y < 15; y++) kabe.push([0, y, 5], [8, y, y === 11 ? 6 : 5]);
  const objs = [{ t: 'room', x: 1, y: 0, w: 7, d: 6, r: 0, c: 0, wall: 1, f: 't', who: 1, d2: 1 }, { t: 'room', x: 10, y: 0, w: 5, d: 7, r: 3, c: 2, wall: 2, f: 's', d2: 2, p1: 0, p2: 9 }, { t: 'bath', x: 2, y: 0, w: 4, d: 3, r: 1, c: 0, rim: 'rock', round: 0 }, { t: 'bath', x: 16, y: 1, w: 3, d: 3, r: 0, c: 3, rim: 'tile', round: 1, ya: 1 }, { t: 'house', x: 11, y: 10, w: 4, d: 3, r: 0, c: 1, st: 'main', fl: 2, roof: 1 }, { t: 'house', x: 16, y: 5, w: 3, d: 3, r: 1, c: 1, st: 'sauna', fl: 1, roof: 1 }, { t: 'gyu', x: 12, y: 8, r: 0, c: 0 }, { t: 'pon', x: 16, y: 10, r: 1, c: 0 }, { t: 'mon', x: 17, y: 15, r: 2, c: 1 }, { t: 'sakura', x: 9, y: 9, r: 0, c: 0 }, { t: 'shi', k: 'rokka', x: 1, y: 9, w: 4, d: 4, r: 1 }, { t: 'shi', k: 'manga', x: 5, y: 9, w: 3, d: 4, r: 2 }, ...kabe.map(([x, y, c], i) => ({ t: 'kabe', x, y, r: 0, c, ...(c === 6 ? { who: i % 4 } : {}) }))];
  g.loadInn(inn(objs)); ok(g.S.objs.length === objs.length, '見る向きのための宿ができる'); q.run(90);
  const s0 = g.snap(), pos = () => JSON.stringify(g.S.objs.map(o => [o.t, ...g.rectOf(o), o.r, o.p1, o.p2])), p0 = pos(), cost = N => [N.want, N.wantIn, N.only, N.rooms.size, [...N.caps.values()].join(), [...N.rooms.values()].map(R => [R.id, R.dana.length, R.wash.length, R.tub.length, R.who].join()).join('/'), [...new Set(N.ins)].length].join('|'), n0 = cost(g.nav()), before = q.saved();
  let same = true, okFit = true, navs = true, count = true, walk = true, seats = true;
  for (let k = 1; k <= 4; k++) {
    const m = g.guests.length; g.mawasu(); same = same && g.snap() === s0; okFit = okFit && g.S.objs.every(o => g.fits(o, g.S.objs)) && g.S.objs.filter(o => o.t === 'shi').every(o => g.sits(o, g.S.objs)); navs = navs && cost(g.nav()) === n0; count = count && g.guests.length === m;
    const N = g.nav(), gt = N.gate; walk = walk && !!gt && g.guests.every(e => { const x = Math.floor(e.x), y = Math.floor(e.y); return e.at || x < 0 || y < 0 || x >= g.GW || y >= g.GD || !N.blk[y * g.GW + x]; });
    seats = seats && g.S.objs.filter(o => o.t === 'shi').every(o => g.shiSeats(o).every(e => e.cell[0] >= o.x && e.cell[1] >= o.y && e.cell[0] < o.x + o.w && e.cell[1] < o.y + o.d));
    if (k === 1) ok(g.GW === 16 && g.GD === 20 && g.S.objs[0].w === 6 && g.S.objs[0].d === 7, '1回まわすと、横とおくゆきが入れかわる'); g.render();
  }
  ok(same, 'どの向きでも、セーブに書く中身は同じ'); ok(okFit, 'まわしても、物は重ならず、設備は部屋の中のまま'); ok(navs, '部屋の数・男女の分け方・入れる人数は、向きでかわらない'); ok(count && walk && seats, '人は消えず、かべの中にも入らない'); ok(pos() === p0 && g.muki === 0, '4回まわすと、ぴったり元にもどる'); ok(q.saved() === before, 'まわしただけでは、セーブを書きかえない');
  // まわした後も、画面のまん中に見えていた所が、まん中のまま
  { q.click('#zin'); g.view.k = 3; const [a, b] = g.P(6, 5); g.view.x += 590 - a; g.view.y += 272 - b; let c = g.cellF(590, 272); let good = true; for (let k = 0; k < 4; k++) { const w = g.GW; g.mawasu(); const e = g.cellF(590, 272); good = good && Math.hypot(e[0] - c[1], e[1] - (w - c[0])) < .01; c = e; } ok(good, 'まわしても、まん中に見えている所は同じ'); }
  // どの向きでも: カードから置く、動かす、大きさを変える、かべ、ゆか、もどす。読み直しても同じ宿
  for (let k = 0; k < 4; k++) {
    const e = start(), h = e.game; h.loadInn({ name: 'y', gw: 14, gd: 18, floor: 'g'.repeat(252), objs: '[]' }); for (let i = 0; i < k; i++) e.$('muki').click(); ok(h.muki === k && h.GW === (k % 2 ? 18 : 14), 'ボタンで向きがかわる ' + k);
    const [cx, cy] = [h.GW / 2 | 0, h.GD / 2 | 0]; e.choose('岩'); e.tap(e.at(cx + .5, cy + .5)); const gh = h.ghost; ok(gh && Math.abs(gh.o.x + gh.o.w / 2 - cx - .5) <= 1 && Math.abs(gh.o.y + gh.o.d / 2 - cy - .5) <= 1, 'おした所に、すけて出る ' + k);
    const g0 = h.snap(); e.$('muki').click(); ok(h.sel && !h.sel.id && h.ghost.ok && h.snap() === g0, 'すけている物も、いっしょにまわる ' + k); for (let i = 0; i < 3; i++) e.$('muki').click(); e.click('[data-act="oku"]'); const o = h.S.objs[0]; ok(o && o.r === 0, 'その向きで、こちら向きに置ける ' + k); h.pick(null);
    const at0 = [o.x, o.y]; e.touch('pointerdown', e.at(o.x + 1.5, o.y + 1.5)); e.wait(.6); e.touch('pointerup', e.at(o.x + 1.5, o.y + 1.5)); ok(h.sel === o, '長くおして選べる ' + k); e.drag(e.at(o.x + 1.5, o.y + 1.5), e.at(o.x + 2.5, o.y + 2.5)); ok(o.x === at0[0] + 1 && o.y === at0[1] + 1, '指の動いた分だけ動く ' + k);
    const w0 = o.w, H = h.handles().find(t => t.x === o.x + o.w && t.y === o.y + o.d), P2 = h.P(o.x + o.w + 1, o.y + o.d); e.drag(H.p, [H.p[0] + P2[0] - h.P(o.x + o.w, o.y + o.d)[0], H.p[1] + P2[1] - h.P(o.x + o.w, o.y + o.d)[1]]); ok(o.w > w0, '手前のかどで大きくなる ' + k); h.pick(null);
    e.click('[data-cat="kabe"]'); e.choose('白いかべ'); e.drag(e.at(1.5, 1.5), e.at(5.5, 1.5), 16); ok([1, 2, 3, 4, 5].every(x => h.S.objs.some(t => t.t === 'kabe' && t.x === x && t.y === 1)), 'かべは、なぞった所につく ' + k);
    e.click('[data-cat="floor"]'); e.choose('石だたみ'); e.drag(e.at(1.5, 3.5), e.at(4.5, 3.5), 16); ok(h.S.floor[3 * h.GW + 2] === 's' && h.S.floor[2 * h.GW + 2] === 'g', 'ゆかも、なぞった所につく ' + k);
    const last = h.snap(), box = JSON.parse(e.saved()), kept = box.inns[box.cur]; ok(kept.gw === 14 && kept.gd === 18 && JSON.stringify([kept.floor, JSON.parse(kept.objs), kept.gw, kept.gd]) === last, 'セーブは、向き0の値 ' + k);
    const r = start({ saved: e.saved() }); ok(r.game.muki === 0 && r.game.snap() === last, '読み直すと、同じ宿 ' + k); let steps = 0; e.$('muki').click(); while (!e.$('undo').disabled && steps++ < 20) { e.$('undo').click(); h.render(); } ok(JSON.parse(h.snap())[1].length === 0 && /^g+$/.test(h.S.floor) && h.muki === (k + 1) % 4, 'まわした後でも、はじめまでもどせる ' + k); while (!e.$('redo').disabled) e.$('redo').click(); ok(h.snap() === last, 'やり直しもできる ' + k); ok(!e.errors.length && !r.errors.length, '向きのまちがいなし ' + k);
  }
  // 庭の広さをかえた後にまわしても、もどせる
  { const e = start(), h = e.game; h.loadInn({ name: 'z', gw: 12, gd: 10, floor: 'g'.repeat(120), objs: JSON.stringify([{ t: 'bath', x: 1, y: 2, w: 3, d: 4, r: 0, c: 0, rim: 'tile', round: 0 }]) }); const f = h.snap(); e.$('muki').click(); e.click('#gsize2'); e.click('[data-g="w"][data-v="1"]'); e.click('#gdone'); ok(h.GW === 11 && h.GD === 12 && JSON.parse(h.snap())[3] === 11, 'まわした向きのまま、庭を広げられる'); e.$('muki').click(); e.$('undo').click(); ok(h.snap() === f, '広げる前にもどせる'); e.$('muki').click(); e.$('muki').click(); ok(h.muki === 0 && h.S.objs[0].x === 1 && h.S.objs[0].y === 2, '物の所も元のまま'); }
  // 門がうしろにある向きでも、人が来て、帰る。人が動いている間にまわしても、止まらない
  for (let k = 1; k < 4; k++) { const e = start(), h = e.game; h.loadInn({ ...inn(objs), wx: 'sun', toki: 'hiru' }); for (let i = 0; i < k; i++) h.mawasu(); const seen = new Set(), still = new Map(); let stop = 0, over = 0; for (let i = 0; i < 8000; i++) { h.step(.05); if (i % 700 === 699) h.mawasu(); for (const t of h.guests) { seen.add(t); if (t.over) over++; const c = t.x.toFixed(2) + t.y.toFixed(2) + t.st, l = still.get(t); if (!l || l[0] !== c) still.set(t, [c, i]); else if (i - l[1] > 900) stop++; } } ok(seen.size > h.guests.length + 4 && !stop && !over && h.guests.length > 3, `向き${k}から: 人が来て、帰る ${seen.size}`); h.render(); ok(!e.errors.length, '人のまちがいなし ' + k); }
  // タブをかえる絵や、べつの宿の小さな絵を作っても、向きはそのまま
  { g.mawasu(); const m = g.muki, s1 = g.snap(); q.click('#more'); q.click('#house'); ok(g.muki === m && g.snap() === s1, '宿の一らんを開いても、向きはそのまま'); ok(!q.errors.length && !q.leaks().length, '見る向きのまちがいなし ' + q.errors.slice(0, 1) + q.leaks()); }
}
// 置けない所で「置く」をおした後も、色をえらべる
{ const e = start(), h = e.game; h.loadInn({ name: 'o', gw: 12, gd: 10, floor: 'g'.repeat(120), objs: JSON.stringify([{ t: 'bath', x: 4, y: 3, w: 4, d: 4, r: 0, c: 0, rim: 'tile', round: 0 }]) }); e.choose('岩'); e.tap(e.at(6, 5)); ok(!h.ghost.ok, '重なる所'); e.click('[data-part="c"]'); e.click('[data-act="oku"]'); ok(!e.$('panel').querySelector('[data-v]') && h.sel, 'ことわられたら、色の一らんはとじる'); e.click('[data-part="c"]'); e.click('[data-v="2"]'); ok(h.sel.c && !e.errors.length, 'もう一度開いて、色をえらべる ' + e.errors); }
// 店: カフェと茶室(部屋の設備)、持ち帰りの店(2マス、庭にも置ける)
{
  const q = start(), g = q.game, K = (x, y, c = 5, o = {}) => ({ t: 'kabe', x, y, r: 0, c, ...o }), ring = (x0, y0, x1, y1, d) => { const l = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x === x0 || x === x1 || y === y0 || y === y1) l.push(K(x, y, x + ',' + y === d ? 6 : 5)); return l; }, inn = (objs, wx = 'sun') => { g.loadInn({ gw: 18, gd: 16, wx, toki: 'hiru', floor: 's'.repeat(288), objs }); g.render(); }, mise = (x, y, r = 0, c = 0) => ({ t: 'mochi', x, y, r, c });
  // どの広さ、どの向きでも、中の物と席がはみ出さず、席まで歩ける
  for (const k of ['kafe', 'chashi']) for (let w = 2; w <= 10; w++) for (let d = 2; d <= 10; d++) for (let r = 0; r < 4; r++) {
    const o = { t: 'shi', k, x: 0, y: 0, w: r % 2 ? d : w, d: r % 2 ? w : d, r }, P = g.shiPlan(o), blk = new Set(P.blk.map(String)), si = g.shiSeats(o); assert.ok(P.pc.every(e => e.x >= 0 && e.x < w && e.y >= 0 && e.y < d) && new Set(P.pc.map(e => e.x + ',' + e.y)).size === P.pc.length, `中の物がかさならない ${k} ${w} ${d}`); assert.ok(si.length, `席がある ${k} ${w} ${d}`); if (w < 3 || d < 3) continue; assert.ok(P.hito.length, `席と宿の人がいる ${k} ${w} ${d}`);
    const seen = new Set(), st = []; for (let x = 0; x < w; x++) if (!blk.has(x + ',' + (d - 1))) st.push([x, d - 1]); while (st.length) { const [x, y] = st.pop(), n = x + ',' + y; if (x < 0 || y < 0 || x >= w || y >= d || seen.has(n) || blk.has(n)) continue; seen.add(n); st.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); } assert.ok(P.seats.every(e => seen.has(e.x + ',' + e.y)), `席まで歩ける ${k} ${w} ${d} ${r}`);
  }
  ok(true, 'カフェと茶室のならび'); const heya = [...ring(0, 0, 12, 9, '6,9'), { t: 'shi', k: 'kafe', x: 1, y: 1, w: 6, d: 5, r: 0 }, { t: 'shi', k: 'chashi', x: 7, y: 1, w: 5, d: 5, r: 0 }];
  inn(heya); const pose = new Set(); for (let i = 0; i < 6000; i++) { g.step(.05); for (const e of g.guests) if (e.st === 'stay' && e.at?.t === 'shi') pose.add(g.shiSeats(e.at)[e.spot].pose); if (i % 500 === 0) g.render(); } ok(['kohi', 'macha'].every(p => pose.has(p)), 'カフェと茶室で、すわって休む ' + [...pose]);
  // 持ち帰りの店: 前で買って、食べながら歩く。食べ終わるまで、おふろには入らない。1人1回
  inn([mise(3, 3, 0, 0), mise(8, 3, 0, 1), mise(13, 3, 0, 2), { t: 'bath', x: 3, y: 8, w: 5, d: 4, r: 0, c: 0, rim: 'hinoki', round: 0 }]); const kau = new Map(), got = new Set(), step = new Set(); let dame = 0, mae = 0, naga = 0;
  for (let i = 0; i < 12000; i++) { g.step(.05); for (const e of g.guests) { if (e.at?.t === 'mochi' && e.st === 'stay') { mae += e.y > 4 ? 0 : 1; if (e.tabe && e.tabe.t === 0 && !e.kazu) { e.kazu = 1; kau.set(e, (kau.get(e) || 0) + 1); got.add(e.tabe.k); } } if (e.tabe) { if ((e.at || e.goal) && (e.at || e.goal).t !== 'mochi') dame++; if (e.path.length) step.add(e); naga = Math.max(naga, e.tabe.t); } } if (i % 1500 === 0) g.render(); }
  ok(got.size === 3 && step.size > 3 && !dame && !mae && naga < 20, `買って、歩いて食べる ${[...got]} ${step.size} ${dame} ${mae} ${naga.toFixed(1)}`); ok(!/tabe|yose|katta/.test(g.snap()), 'セーブには書かない');
  // かべにそうと、すき間なくつく。どの向きでも
  for (const [r, x, y, side] of [[0, 4, 3, 0], [1, 3, 5, 0], [2, 4, 8, 0], [3, 11, 5, 0], [0, 3, 3, 1], [0, 10, 3, 2]]) { inn([...ring(2, 2, 12, 9, '9,9'), mise(x, y, r)]); const o = g.S.objs.find(e => e.t === 'mochi'); for (let m = 0; m < 4; m++) { g.render(); ok(o.yose[side] === 1 || g.S.objs.find(e => e.t === 'mochi').yose[side] === 1, `かべによせる ${r} ${side} ${m}`); g.mawasu(); q.run(.1); } }
  inn([mise(5, 5)]); g.render(); ok(!g.S.objs[0].yose.some(v => v), '庭のまん中では、そのまま');
  // 雪は屋根にだけつもり、かざりと台はそのまま
  { const cut = (wx, c) => { inn([mise(8, 8, 0, 1)], wx); q.run(8); g.guests.length = 0; g.render(); const v = q.$('cv'), p = v.getContext('2d').getImageData(0, 0, v.width, v.height).data; let n = 0; for (let i = 0; i < p.length; i += 4) if (c.every((e, k) => Math.abs(p[i + k] - e) < 16)) n++; return n; }, r = c => cut('snow', c) / cut('sun', c), a = r([111, 134, 176]), b = r([168, 104, 60]); ok(a < .4 && b > .8, `雪は、屋根にだけ ${a.toFixed(2)} ${b.toFixed(2)}`); }
  // 前がふさがる所には置けない。売り物は、えらんでかえられる
  inn([{ t: 'iwa', x: 5, y: 6, r: 0, c: 0 }, { t: 'iwa', x: 6, y: 6, r: 0, c: 0 }]); const it = { id: 0, t: 'mochi', r: 0, c: 0 }; ok(!g.sits({ ...it, x: 5, y: 5 }, g.S.objs) && g.sits({ ...it, x: 6, y: 5 }, g.S.objs) && !g.sits({ ...it, x: 5, y: 15 }, g.S.objs), '前に人の立つ所がいる');
  inn([mise(5, 5)]); g.pick(g.S.objs[0]); q.click('[data-part="c"]'); q.click('[data-v="2"]'); ok(g.S.objs[0].c === 2, 'かき氷の店にする'); q.click('[data-act="back"]'); q.click('[data-act="turn"]'); ok(g.S.objs[0].r === 3 || g.S.objs[0].r === 1, '回せる'); await wait(1100); ok(start({ saved: q.saved() }).game.S.objs[0].c === 2, '開き直しても、同じ売り物');
  for (const n of ['持ち帰りの店', 'カフェ', '茶室']) { const v = start(); v.click(`[data-cat="${n[0] === '持' ? 'set' : 'naka'}"]`); ok([...v.$('cards').children].some(c => c.getAttribute('aria-label')?.includes(n)), 'カードがある ' + n); }
  ok(!q.errors.length && !q.leaks().length, '店で、まちがいなし ' + q.errors);
}
// 部屋の戸のはば: 1マス、2マス、3マスからえらぶ。前からある戸は1マスのまま
{
  const q = start(), g = q.game, K = (x, y, c = 5, o = {}) => ({ t: 'kabe', x, y, r: 0, c, ...o }), ring = (x0, y0, x1, y1, ...d) => { const l = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x === x0 || x === x1 || y === y0 || y === y1) l.push(K(x, y, d.includes(x + ',' + y) ? 6 : 5)); return l; };
  const inn = objs => { g.loadInn({ gw: 16, gd: 16, wx: 'sun', floor: 's'.repeat(256), objs }); g.render(); }, at = (x, y) => g.S.objs.find(o => o.t === 'kabe' && o.x === x && o.y === y), to = () => g.S.objs.filter(o => o.c === 6 && o.t === 'kabe').map(o => o.x + ',' + o.y).sort().join(' '), heya = () => { g.render(); return g.ins().filter(v => v > 0).length; };
  const has = k => q.win.document.querySelector(k), haba = n => { if (!has('[data-part="haba"]')) q.click('[data-act="back"]'); q.click('[data-part="haba"]'); q.click(`[data-v="${n - 1}"]`); }, era = (x, y) => { g.pick(at(x, y)); g.render(); };
  inn(ring(2, 2, 11, 10, '6,10')); const mae = g.snap(), n0 = heya(); ok(!/"h":/.test(mae), '前の宿のセーブは、かわらない'); era(6, 10); haba(3); ok(to() === '5,10 6,10 7,10' && heya() === n0 && g.sel === at(6, 10), '3マスに広がり、部屋のまま ' + to());
  await wait(1100); ok(start({ saved: q.saved() }).game.S.objs.filter(o => o.h).length === 3, '開き直しても、はばが残る');
  q.click('[data-act="back"]'); q.click('[data-part="who"]'); q.click('[data-v="3"]'); ok([5, 6, 7].every(x => at(x, 10).who === 2), 'のれんは、3マスともかわる');
  haba(2); ok(to().split(' ').length === 2 && at(7, 10).c === 5 && at(5, 10).c === 6 && heya() === n0, 'せまくした分は、かべにもどる ' + to()); q.click('#undo'); ok(to() === '5,10 6,10 7,10', 'もどせる'); era(7, 10); haba(1); ok(to() === '6,10' && !at(6, 10).h && !at(7, 10).h && !at(7, 10).who && heya() === n0, '1マスにもどる ' + to());
  q.click('#undo'); q.hold(q.at(5.5, 10.5)); ok(g.sel?.c === 6, '広い戸をえらぶ'); const s = g.sel; q.drag(q.at(s.x + .5, 10.5), q.at(s.x + .5, 13.5)); ok(to() === '5,13 6,13 7,13', 'まとめて動く ' + to()); q.click('#undo'); era(6, 10); q.click('[data-act="del"]'); ok(!to() && !at(5, 10) && !at(7, 10), 'まとめて消える'); q.click('#undo'); ok(to() === '5,10 6,10 7,10', '消した戸がもどる');
  // 4つの向きで、同じようにできる。人は、はばのどこでも通れる
  for (let r = 0; r < 4; r++) { g.render(); const o = g.S.objs.filter(o => o.c === 6), l = o.map(e => e.ban).sort(); ok(o.length === 3 && new Set(o.map(e => e.ban)).size === 3 && l.every(b => b[2] === '3'), '1まいののれん ' + l); g.pick(o[1]); haba(2); ok(g.S.objs.filter(e => e.c === 6).length === 2, 'まわしても、はばをかえられる'); q.click('#undo'); g.mawasu(); q.run(.1); }
  const N = g.nav(); ok([5, 6, 7].every(x => !N.blk[10 * 16 + x]), '戸のはば全部が通り道');
  // 広げられない時は、わけを言って、何もかえない
  const dame = (objs, x, y, n, w) => { inn(objs); era(x, y); const b = g.snap(); haba(n); ok(g.snap() === b && q.$('toast').textContent.includes(w), `広げられない: ${w} ` + q.$('toast').textContent); };
  dame(ring(2, 2, 5, 10, '3,10'), 3, 10, 3, '角'); dame(ring(2, 2, 11, 10, '5,10', '6,10', '4,10'), 5, 10, 2, 'となりに戸'); dame([...ring(2, 2, 11, 10, '6,10'), ...[4, 5, 7, 8].map(x => ({ t: 'jihan', x, y: 11, r: 0, c: 0 }))], 6, 10, 2, '前に物'); dame([K(6, 6, 6)], 6, 6, 2, 'かべが足りません');
  inn(ring(2, 2, 11, 10, '3,10')); era(3, 10); haba(3); ok(to() === '3,10 4,10 5,10', '角のとなりでは、あいている方へ広がる ' + to()); era(4, 10); q.click('[data-part="c"]'); q.click('[data-v="5"]'); ok(!to() && !/"h":/.test(g.snap()), '種類をかべにすると、全部がかべになる');
  inn([...ring(2, 2, 11, 10, '4,10', '5,10', '6,10')]); era(5, 10); ok(g.S.objs.every(o => !o.ban), '前からならんでいた戸は、1マスずつのまま'); inn([K(3, 3, 6, { h: 1 }), K(4, 3, 6, { h: 1 }), K(6, 3, 6, { h: 1 }), K(8, 3, 6, { h: 'x' })]); ok(g.S.objs.filter(o => o.h).length === 2, 'はなれた戸は、べつの戸');
  ok(!q.errors.length && !q.leaks().length, '戸のはばで、まちがいなし ' + q.errors);
}
// 設備のゆかは、4つの辺のどこでも、すきまなくかべにつく。かべが折れて部屋がつづく所や、かべのない所には、のびない
// 男湯に入る人と女湯に入る人が、見た目とそろっている。同じ種類で男女に分かれる時は、服でも、ゆかたでも、湯の中でも、形がちがう
{
  const g = start().game, onna = new Set(['bun', 'long', 'mokohana']), K = g.KINDS.filter(k => !k.bu && k.id !== 'staff' && !k.kid), l = [], n = [0, 0, 0], kata = (kind, v, mode, pose) => { const s = g.person({ kind, v }, mode, pose, 0, false); return [...s.dx].map((x, i) => [x, s.dy[i], s.c[i]].join()).sort().join(' '); };
  for (const k of K) { const kind = g.KINDS.indexOf(k), w = k.cols.map((_, v) => g.whose({ kind, v })), hair = v => (k.hairs ? k.hairs[v] : k.hair) || ''; w.forEach((q, v) => { n[q]++; if ((q === 2) !== onna.has(hair(v)) || !q || k.hairs && k.hairs.length !== k.cols.length) l.push(k.id + v + ' ' + hair(v) + ' ' + q); }); for (const a of w.keys()) for (const b of w.keys()) if (w[a] === 1 && w[b] === 2 && [['own', 'walk'], ['yu', 'walk'], ['wash', 'bath']].some(([m, p]) => kata(kind, a, m, p) === kata(kind, b, m, p))) l.push(k.id + ' が同じ形'); }
  ok(!l.length, '見た目と男女がそろう ' + l); ok(n[1] >= 12 && n[2] >= 12, `男の人も女の人も、じゅうぶんいる ${n[1]} ${n[2]}`); const o = g.KINDS.findIndex(k => k.id === 'tsue'); ok([0, 1].every(v => g.whose({ kind: o, v }) === 1), 'つえのおじいさんは、2人とも男湯');
}
// あと少しで部屋になる所を、光らせて教える。庭のしきりや、できた部屋、入口の広い囲いには出さない
{
  const q = start({ w: 1180, h: 820 }), g = q.game, K = (x, y, c = 5) => ({ t: 'kabe', x, y, r: 0, c }), ring = (a, b, c, d, no = [], ch = {}) => { const l = []; for (let x = a; x <= c; x++) for (let y = b; y <= d; y++) if ((x === a || x === c || y === b || y === d) && !no.includes(x + ',' + y)) l.push(K(x, y, ch[x + ',' + y] ?? 5)); return l; }, load = (objs, gw = 16, gd = 16) => g.loadInn({ gw, gd, floor: 'g'.repeat(gw * gd), objs, toki: 'hiru', wx: 'sun' }), see = (objs, ...z) => { load(objs, ...z); return g.oshii().map(o => (o.kabe ? 'k' : '') + o.cells.map(c => c.join()).sort().join(' ')).join('/'); };
  const shiro = Object.fromEntries(Array.from({ length: 256 }, (_, i) => [i % 16 + ',' + (i >> 4), 0])), door = { '6,11': 6 };
  for (const [name, objs, want] of [['できた部屋', ring(4, 4, 11, 11, [], door), ''], ['角のぬけ', ring(4, 4, 11, 11, ['11,11'], door), '11,11'], ['おくの角のぬけ', ring(4, 4, 11, 11, ['4,4'], door), '4,4'], ['2マスのあき', ring(4, 4, 11, 11, ['6,11', '7,11']), '6,11 7,11'], ['のれんの門を戸のかわりに', [...ring(4, 4, 11, 11, ['6,11', '7,11', '8,11']), { t: 'mon', x: 6, y: 11, r: 0, c: 0 }], '6,11 7,11 8,11'], ['白いかべがまざる', ring(4, 4, 11, 11, [], { ...door, '11,7': 0, '11,8': 0 }), 'k11,7 11,8'], ['庭のはし', [...ring(-1, 5, 6, 10, ['-1,5', '-1,6', '-1,7', '-1,8', '-1,9', '-1,10'], { '3,10': 6 })], '0,6 0,7 0,8 0,9'],
    ['入口が広い', ring(4, 4, 11, 11, ['5,11', '6,11', '7,11', '8,11', '9,11']), ''], ['庭のしきりの中の部屋', [...ring(4, 4, 9, 9, [], { '6,9': 6 }), ...ring(1, 1, 14, 14, [], shiro)], ''], ['しきりだけ', ring(1, 1, 14, 14, ['5,14'], shiro), ''], ['1本のかべ', [2, 3, 4, 5, 8, 9, 10].map(x => K(x, 5)), ''], ['何もない', [], '']]) ok(see(objs) === want, `${name}: ${see(objs)}`);
  // 向きをまわしても同じ所。手を止めて少したってから、1回だけことばが出る
  load(ring(4, 4, 11, 11, ['11,11'], door)); g.mawasu(); ok(g.oshii().length === 1 && g.oshii()[0].cells.join() === '11,4', 'まわしても、同じ所 ' + g.oshii()[0]?.cells); const T = () => q.$('toast').hidden ? '' : q.$('toast').textContent;
  load(ring(4, 4, 11, 11, ['9,11', '10,11', '11,11'], door)); q.click('[data-cat="kabe"]'); q.choose('部屋のかべ'); q.drag(q.at(9.5, 11.5), q.at(10.5, 11.5)); g.render(); ok(!T(), 'かべを引いた すぐ後には、何も言わない'); q.run(2.2); g.render(); ok(/ふさぐと、部屋/.test(T()), '手を止めると、あいている所を教える ' + T()); q.tap(q.at(11.5, 11.5)); g.render(); ok(/部屋ができた！/.test(T()) && !g.oshii().length, 'ふさぐと、部屋ができる'); q.run(3);
  load(ring(4, 4, 11, 11, [], { ...door, '11,7': 0 })); q.click('[data-cat="kabe"]'); q.choose('部屋のかべ'); q.tap(q.at(11.5, 7.5)); ok(/部屋ができた！/.test(T()), 'ちがうかべの上をおすと、部屋のかべにかわって、部屋ができる');
  g.loadInn({ gw: 16, gd: 16, floor: 's'.repeat(256), objs: ring(4, 4, 11, 11, ['6,11']) }); q.click('[data-cat="kabe"]'); q.choose('部屋の戸'); q.tap(q.at(6.5, 11.5)); ok(g.S.floor === 's'.repeat(256) && g.ins().some(v => v > 0), '自分でしいたゆかは、そのまま');
  // 部屋の設備をえらんでいる間は、置ける部屋の中が明るい
  load(ring(4, 4, 11, 11, [], door)); g.guests.length = 0; const px = (x, y) => { g.render(); const c = q.$('cv'), [a, b] = q.at(x, y), d = c.getContext('2d').getImageData(Math.round(a * 2), Math.round(b * 2), 1, 1).data; return [d[0], d[1], d[2]].join(); }; q.click('[data-cat="naka"]'); const [a0, b0] = [px(8.5, 8.5), px(13.5, 13.5)]; q.choose('ロッカー'); q.run(12); g.guests.length = 0; ok(px(8.5, 8.5) !== a0 && px(13.5, 13.5) === b0, '部屋の中だけが明るい');
  // かべの多い広い庭でも、すぐに調べられる
  const big = []; for (let y = 0; y < 36; y++) for (let x = 0; x < 36; x++) if ((x % 6 === 0 || y % 6 === 0) && (x * 7 + y * 5) % 11) big.push(K(x, y)); load(big, 36, 36); g.nav().oshii = null; const t0 = performance.now(); g.oshii(); const ms = performance.now() - t0; ok(ms < 400, `広い庭でも ${ms.toFixed(0)}ミリ秒`); ok(!q.errors.length && !q.leaks().length, 'エラーが出ない ' + q.errors);
}
// 部屋の中の設備(ロッカーやドライヤーなど)には、どの向きから見ても、どんな天気でも、雪がつもらず、ぬれない。かべの一部を消して、部屋ではなくなった時も同じ
{
  const q = start({ w: 900, h: 700 }), g = q.game, K = (x, y, c = 5) => ({ t: 'kabe', x, y, r: 0, c }), ring = (a, b, c, d, to, no = '') => { const l = []; for (let x = a; x <= c; x++) for (let y = b; y <= d; y++) if ((x === a || x === c || y === b || y === d) && x + ',' + y !== no) l.push(K(x, y, to.includes(x + ',' + y) ? 6 : 5)); return l; };
  const naka = (x, y, l) => l.map(([k, a, b, w, d, r]) => ({ t: 'shi', k, x: x + a, y: y + b, w, d, r })), F = [['kami', 0, 0, 4, 3, 0], ['rokka', 4, 0, 4, 4, 0], ['rokka', 0, 4, 4, 3, 1], ['kami', 4, 4, 3, 4, 3]], all = Object.keys(g.SHI), row = l => l.flatMap((k, i) => naka(1 + (i % 3) * 6, 1 + (i / 3 | 0) * 6, [[k, 0, 0, 5, 4, i % 4]])), big = [...ring(0, 0, 19, 13, ['9,13', '10,13', '11,13'])];
  const inns = { 部屋: [...ring(3, 3, 12, 12, ['6,12', '7,12']), ...naka(4, 4, F)], おふろ場: [{ t: 'room', x: 3, y: 3, w: 10, d: 10, r: 0, c: 1, wall: 1, f: 't' }, ...naka(3, 3, F)], 'はばの広い戸': [...ring(3, 3, 12, 12, ['6,12', '7,12', '8,12']).map(o => o.c === 6 ? { ...o, h: 1 } : o), ...naka(4, 4, F)], 'かべがあいた部屋': [...ring(3, 3, 12, 12, ['6,12'], '12,7'), ...naka(4, 4, F)], 'かべのない所': naka(4, 4, F), 設備ぜんぶ1: [...big, ...row(all.slice(0, 6))], 設備ぜんぶ2: [...big, ...row(all.slice(6))] };
  const look = (objs, wx) => { g.loadInn({ gw: 20, gd: 16, toki: 'hiru', floor: 'g'.repeat(320), objs, wx }); for (let i = 0; i < 8; i++) { g.step(1); g.guests.length = 0; } return [0, 1, 2, 3].map(() => { g.render(); const r = [g.gazo, g.nushi, new Set(g.S.objs.filter(o => o.t === 'shi').map(o => o.id)), g.S.objs.length]; g.mawasu(); return r; }); };
  for (const [name, objs] of Object.entries(inns)) { const a = look(objs, 'sun'); ok(a[0][2].size === objs.filter(o => o.t === 'shi').length && a.every(r => r[1].some(i => r[2].has(i))), name + 'の設備が見える'); for (const wx of ['snow', 'blizz', 'rain', 'thunder']) { const b = look(objs, wx); let bad = 0, soto = 0; for (let m = 0; m < 4; m++) for (let n = 0; n < a[m][0].length; n++) if (a[m][0][n] !== b[m][0][n]) a[m][2].has(a[m][1][n]) ? bad++ : soto++; ok(!bad && soto > 500, `${name}の設備には、天気がかからない ${wx} ${bad}`); } }
}
{
  const q = start(), g = q.game, K = (x, y, c = 5) => ({ t: 'kabe', x, y, r: 0, c }), ring = (x0, y0, x1, y1, d) => { const l = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x === x0 || x === x1 || y === y0 || y === y1) l.push(K(x, y, d === x + ',' + y ? 6 : 5)); return l; }, inn = (objs, wx = 'sun') => { g.loadInn({ gw: 16, gd: 16, wx, floor: 's'.repeat(256), objs }); q.run(3); g.render(); };
  for (const k of ['kutsu', 'yasumi', 'baiten']) for (let r = 0; r < 4; r++) {
    inn([...ring(2, 2, 11, 9, '6,9'), { t: 'shi', k, x: 3, y: 3, w: 8, d: 6, r }]); for (let m = 0; m < 4; m++) { const o = g.S.objs.find(e => e.t === 'shi'), [a, b, c, d] = g.rectOf(o), at = (x, y) => g.ten(x, y).o; ok(o.soi === [d - b, d - b, c - a, c - a].map(n => '11'.repeat(n)).join('/'), `まわりがぜんぶかべ ${k}${r}${m}`); const s = [...Array((c - a) * 4 - 1)].every((_, i) => at(a + i / 4 + .1, b - .12) === o) && [...Array((d - b) * 4 - 1)].every((_, i) => at(a - .12, b + i / 4 + .1) === o); ok(s, `おくのかべとの間に、部屋のゆかが見えない ${k}${r}${m}`); g.mawasu(); q.run(.1); g.render(); }
  }
  const L = [...ring(2, 2, 11, 9, '6,9'), K(6, 6), K(7, 6), K(8, 6), K(8, 7), K(8, 8)]; inn([...L, { t: 'shi', k: 'kutsu', x: 4, y: 4, w: 4, d: 2, r: 0 }, { t: 'bench', x: 4, y: 7, r: 0, c: 0 }]); const o = g.S.objs.find(e => e.t === 'shi'); ok(o.soi === '0000/0000/00001111/00000000', 'かべのはしまでだけ、のびる ' + o.soi); ok(!/soi/.test(q.saved()), 'セーブには書かない');
  g.pick(o); const p0 = [o.x, o.y]; q.drag(q.at(5.5, 5), q.at(4.5, 4)); g.render(); ok(o.x === p0[0] - 1 && o.y === p0[1] - 1 && o.soi === '0000/1111/00000000/11111111', '動かすと、つく辺もかわる ' + o.soi);
  // 切ってあるかべの上には、雪がつもらない。高いかべと、庭のかべにはつもる
  const white = c => (c & 255) > 200 && (c >> 16 & 255) > (c & 255), top = (x, y, k) => [...Array(12)].filter((_, i) => white(g.ten(x + i / 12, y + .5, k).c)).length;
  inn([...ring(2, 2, 11, 9, '6,9'), ...[3, 4, 5].map(x => K(x, 13, 0))], 'blizz'); ok(!top(8, 9, 11) && top(8, 2, 32) > 9 && top(4, 13, 23) > 9, '雪のつもる所 ' + [top(8, 9, 11), top(8, 2, 32), top(4, 13, 23)]);
  // せなかが手前に来て低くなる物は、元の高さまでを、うすくすかしてかく。どの種類も、大きさがかわって見えない
  for (const k of ['kutsu', 'rokka', 'kami', 'uke', 'geemu', 'manga', 'baiten']) { const l = [0, 1, 2, 3].map(r => g.shiPlan({ t: 'shi', k, x: 0, y: 0, w: 5, d: 5, r }).pc.filter(p => p.kiru)); ok(!l[0].length && l[2].length > 2 && l.flat().every(p => p.low), `すかす物 ${k} ` + l.map(e => e.length)); }
  { const kazu = objs => { inn(objs); const a = g.gazo, [m, l] = g.SUKE; g.SUKE[0] = g.SUKE[1] = 0; g.changed(); g.render(); const b = g.gazo; g.SUKE[0] = m; g.SUKE[1] = l; g.changed(); g.render(); return a.reduce((n, c, i) => n + (c !== b[i]), 0); };   // すけて見えている画素の数
    const kutsu = r => ({ t: 'shi', k: 'kutsu', x: 5, y: 5, w: 6, d: 4, r }), n = [0, 2].map(r => kazu([kutsu(r)])), mori = ring(2, 2, 11, 9, '6,9');
    ok(!n[0] && n[1] > 200, '低くしたくつ箱の上が、すけて見える ' + n); ok(kazu(mori) > 500 && !kazu([3, 4, 5].map(x => K(x, 13, 0))), '切ってあるかべの上が、すけて見える'); }
  ok(!q.errors.length && !q.leaks().length, 'かべのまちがいなし ' + q.errors.slice(0, 1) + q.leaks());
}
// でたらめに遊んでも、物が重なったり止まったりしない
for (const [w, h] of [[1180, 600], [820, 1000], [390, 700], [667, 331]]) {
  const q = start({ w, h }), R = Math.random, seen = l => [...l].filter(e => !e.closest('[hidden]')); 
  for (let i = 0; i < 300; i++) { const z = R(), one = l => l.length && l[R() * l.length | 0].click(); if (z < .15) one(seen(q.win.document.querySelectorAll('#tabs button,#gsize2,#muki,#night,#wxpop button,#tokipop button'))); else if (z < .4) one(seen(q.$('cards').children)); else if (z < .5) q.hold([R() * w, R() * h]); else if (z < .7) q.drag([R() * w, R() * h], [R() * w, R() * h], 4); else if (z < .75) q.click('#undo'); else if (z < .95) one(seen(q.$('panel').querySelectorAll('button'))); else { q.run(1); if (q.$('gpanel').hidden === false) q.click('#gdone'); } if (i % 30 === 0) q.game.render(); for (const o of q.game.S.objs) assert.ok(q.game.fits(o, q.game.S.objs)); }
  ok(!q.errors.length, `でたらめに300回 ${w}×${h} ` + q.errors.slice(0, 1)); ok(!q.leaks().length, '決めていない名前を使っていない ' + q.leaks());
}
ok(![a, b, c, old].some(q => q.errors.length), 'まちがいが出ていない');

// 電波なしと、新しい版。同じ住所に別のサイトが並ぶ置き方(/hakoniwa-yado/)で確かめる
const type = { '.html': 'text/html', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' }; let page = html, code = 200, slow = false;
const server = createServer(async (q, r) => { if (slow) await wait(5000); const p = new URL(q.url, 'http://x').pathname; if (p === '/hakoniwa-yado/' || p === '/hakoniwa-yado/index.html') { r.writeHead(code, { 'content-type': 'text/html' }); return r.end(page); } const f = p.startsWith('/hakoniwa-yado/') && doc(p.slice('/hakoniwa-yado/'.length)); if (!f || !existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': type[extname(p)] || 'text/plain' }); r.end(readFileSync(f)); });
await new Promise(r => server.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${server.address().port}/hakoniwa-yado/`, boxes = new Map([['hakoniwa-yado-old', new Map()], ['other-app', new Map()]]);
const key = (q, cut) => { const u = new URL(typeof q === 'string' ? q : q.url, base); if (cut) u.search = ''; return u.href; };
const caches = { async open(name) { if (!boxes.has(name)) boxes.set(name, new Map()); const m = boxes.get(name); return { async addAll(l) { for (const q of l) { const r = await fetch(q); if (!r.ok) throw Error(q.url); m.set(key(q), r); } }, async put(q, r) { m.set(key(q), r); }, async match(q, o) { return m.get(key(q, o?.ignoreSearch))?.clone(); } }; }, keys: async () => [...boxes.keys()], delete: async k => boxes.delete(k) };
const on = {}, self = { addEventListener: (t, f) => { on[t] = f; }, skipWaiting: async () => {}, clients: { claim: async () => {} }, registration: { scope: base } };
vm.runInNewContext(readFileSync(doc('sw.js'), 'utf8'), { self, caches, URL, fetch, setTimeout, location: new URL(base), Request: class extends Request { constructor(u, o) { super(new URL(u, base), o); } } });
const fire = async (t, e = {}) => { let p; on[t]({ ...e, waitUntil: x => { p = x; }, respondWith: x => { p = x; } }); return p; }, get = (u, mode = 'no-cors') => fire('fetch', { request: { url: new URL(u, base).href, method: 'GET', mode } }), body = async () => (await get('./', 'navigate')).text();
await fire('install'); await fire('activate'); ok(!boxes.has('hakoniwa-yado-old') && boxes.has('other-app'), '前の版の控えだけを消す'); ok(await body() === html, 'つながっているとき');
const next = html.replace('</title>', ' 2</title>'); page = next; ok(await body() === next, '次に開くと新しい版になる'); page = 'x'; code = 500; ok(await body() === next, '置き場所がこわれていても、前の画面で開く'); code = 200; page = next; slow = true; const t = Date.now(); ok(await body() === next && Date.now() - t < 4000, '電波が悪くても3秒で開く');
// となりのサイト(同じ住所の別の階層)には手を出さない。アプリの名前や入口は、この階層の中におさまる
const man = JSON.parse(readFileSync(doc('manifest.webmanifest'), 'utf8')), at = u => new URL(u, base + 'manifest.webmanifest').href;
ok(at(man.start_url) === base && at(man.scope) === base && man.icons.every(i => at(i.src).startsWith(base)), '入口もアイコンも、この階層の中');
ok(man.id === undefined || new URL(man.id, new URL(base).origin).href.startsWith(base), 'アプリの見分けが、となりのサイトとぶつからない');
ok(![...html.matchAll(/(?:src|href)="(\/[^"]*)"/g)].length, '上の階層から始まる行き先がない');
{ const s = tameshi(html, 'x'), f = existsSync(doc('tameshi/index.html')) ? readFileSync(doc('tameshi/index.html'), 'utf8') : s; ok([s, f].every(q => !q.includes('onsen-yado.v2') && !q.includes('serviceWorker') && !q.includes('"./') && q.includes('noindex')), 'ためしの画面は、本物の宿のセーブにさわらない'); ok(await get('./tameshi/', 'navigate') === undefined, 'ためしの画面には、取っておいた画面を出さない'); }
ok(await get('/other-site/', 'navigate') === undefined && await get('/other-site/a.png') === undefined, 'となりのサイトの読みこみは、そのまま通す');
{ const q = start({ other: { 'other-site': 'x' } }); q.card('岩'); ok(q.win.localStorage.getItem('other-site') === 'x' && Object.keys(q.win.localStorage).every(k => k === 'other-site' || k.startsWith('onsen-yado.')), 'ほぞんの名前は、このゲームだけのもの'); }
server.close(); server.closeAllConnections(); ok(await body() === next, '電波がなくても開く'); ok((await (await get('./fonts/DotGothic16-Regular.woff2')).arrayBuffer()).byteLength > 3e5, '電波がなくても文字が出る');
console.log(`${n}こ、ぜんぶ通りました`); process.exit(0);
