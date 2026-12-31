// ---- 戦国武将 ----
// たまに馬で来る、とくべつなお客さん。ふやす時は BUSHO に1人たすだけでよい。
// star はめずらしさ。いちばん広く治めた時の石高(おおよそ)で決める: ★ 60万石より下、★★ 60万石から、★★★ 200万石から。kome はその石高(万石、画面には出さない)
// cols は [よろい, おび・ももひき, かみ, おどし糸, かぶと, かざり]、yu は [ゆかた, おび]、uma は [馬, たてがみ, くらの布]
// せりふは、このゲームのために新しく書いたもの。本人が言ったとつたわる言葉ではない
const STAR = k => k >= 200 ? 3 : k >= 60 ? 2 : 1;
const BUSHO = [
  { id: 'masamune', na: '伊達政宗', yomi: 'だて まさむね', kome: 114, mon: 'mitsubiki', kabuto: 'tsuki', mage: 'mage', kao: 'katame', cols: ['#3a3d52', '#5a6078', '#2b2433', '#4d5470', '#30334a'], yu: ['#39415f', '#e2b13c'], uma: ['#5c4a48', '#2b2433', '#4a5fa8'], say: ['おれが、まさむねだ！', '三日月のかぶと、見たか？', 'かっこよく、入るぞ！', 'うまい料理は、あるか？', 'おしゃれな宿だな！'] },
  { id: 'kenshin', na: '上杉謙信', yomi: 'うえすぎ けんしん', kome: 120, mon: 'suzume', kabuto: 'izuna', mage: 'zukin', cols: ['#4a4460', '#6f5a98', '#3a2f3f', '#8a62c0', '#3d3a55'], yu: ['#8a6fc4', '#f4f0e6'], uma: ['#f2ece0', '#c9c2b4', '#8a62c0'], say: ['わたしが、けんしんだ', '静かで、よい湯だ', '雪の日にも、また来たい', '月のきれいな宿だな', 'みなに、親切にな'] },
  { id: 'shingen', na: '武田信玄', yomi: 'たけだ しんげん', kome: 122, mon: 'hishi', kabuto: 'shaguma', mage: 'bozu', kao: 'hige', cols: ['#b8322e', '#6a2430', '#2f2630', '#e8893a', '#8f2a2c'], yu: ['#c23a34', '#3a2f3f'], uma: ['#7a4a2c', '#33241f', '#c23a34'], say: ['わしが、しんげんだ', '山の湯は、大すきだ！', '風のように、来たぞ！', 'ここを、かくし湯にしよう', 'どっしり、つかるぞ'] },
  { id: 'ieyasu', na: '徳川家康', yomi: 'とくがわ いえやす', kome: 250, mon: 'aoi', kabuto: 'kin', mage: 'mage', kao: 'maru', cols: ['#e6b437', '#c08a2c', '#4a3a34', '#c9952c', '#f0c44c'], yu: ['#4f8f6a', '#f0d9a0'], uma: ['#c79a62', '#6a4a30', '#e6b437'], say: ['わしが、いえやすじゃ', 'あせらず、ゆっくりじゃ', 'この湯を、持ち帰りたい', '早ね早起きが、一番じゃ', 'よい宿じゃのう'] },
  { id: 'nobunaga', na: '織田信長', yomi: 'おだ のぶなが', kome: 700, mon: 'mokko', kabuto: 'mokko', mage: 'chasen', kao: 'kuchi', cols: ['#2f4a94', '#8f2a3c', '#2b2433', '#c2324f', '#27396f'], yu: ['#2f4a94', '#c2324f'], uma: ['#40384a', '#221c2a', '#c2324f'], say: ['わしが、のぶながだ！', '新しい物は、あるか？', 'この湯、気に入った！', 'みなの者、元気か！', '世界は、広いぞ！'] },
  { id: 'hideyoshi', na: '豊臣秀吉', yomi: 'とよとみ ひでよし', kome: 1850, mon: 'kiri', kabuto: 'barin', mage: 'usui', kao: 'warai', cols: ['#e9edf4', '#c23a4a', '#8d8590', '#ffffff', '#5a6078'], yu: ['#f0c44c', '#c23a4a'], uma: ['#a8683c', '#4a2f24', '#f0c44c'], say: ['わしが、ひでよしじゃ！', '金の湯ぶねは、ないのか？', 'みんなで、花見をしよう！', 'ははは、にぎやかじゃ！', '一番えらい人も、湯が一番'] },
].map(b => ({ ...b, star: STAR(b.kome) }));
// かぶと。体の絵に重ねる。kabuto [左のはし, 上からの段, 絵] を前とうしろで持つ。p はかぶと、n はしころ、y は金
const pix = (w, h, f) => Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => f(x, y) || '.').join(''));
const fuchi = a => { const g = ['', ...a, ''].map(r => '.' + r.padEnd(a[0].length, '.') + '.'); return g.map((r, y) => [...r].map((c, x) => c !== '.' ? c : [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => (g[y + j]?.[x + i] || '.') !== '.') ? 'o' : '.').join('')); };   // まわりに線をつける
const HACHI = [['.....oooooo......', '....oppppppo.....', '...oppppppppo....', '...oppppppppo....', '..oyyyyyyyyyyyo..', '.onnoooooooooonno', '.onno........onno', 'onnno........onno', 'onnno........onno', '.ooo..........oo.'], ['.....oooooo......', '....oppppppo.....', '...oppppppppo....', '...oppppppppo....', '...oppppppppo....', '..onnnnnnnnnno...', '.onnnnnnnnnnnno..', 'onnnnnnnnnnnnnno.', 'onononononononoo.', '.oooooooooooooo..']];
const hachi = (mae, ushiro, f = r => r) => HACHI.map((a, i) => [...(ushiro ? [ushiro[i] || ushiro[0]] : []), [-2, -2, a.map(f)], ...(mae && !i ? [mae] : [])]);
const TSUKI = fuchi(pix(25, 13, (x, y) => (x - 12) ** 2 + (y - 1.6) ** 2 < 121 && (x - 12.7) ** 2 + (y + 2.2) ** 2 > 132 && y > (x < 12 ? 2 : -1) && 'y'));
const BARIN = fuchi(pix(27, 16, (x, y) => { const a = x - 13, b = 14 - y, l = Math.hypot(a, b), t = Math.atan2(b, a) * 11 / Math.PI; return b >= -1 && l < 13.6 - Math.abs(t % 1 - .5) * 5 && l > 3 && (Math.abs(t % 1 - .5) > .36 ? 'g' : 'y'); }));
const KE = i => pix(20, 17, (x, y) => { const a = Math.abs(x - 9.5), out = y < 5 ? Math.hypot(a, (5 - y) * 1.35) < 8 : a < 8 + (y > 9 ? .9 : 0) && y < 15 + (x * 7 % 3) - a * .2, face = !i && y > 5 && x > 5 && x < 14; return out && !face && ((x * 3 + (y >> 2)) % 5 === 0 ? 'i' : 't'); });
const KABUTO = {
  tsuki: hachi([-7, -11, TSUKI], [[-20, -20, ['.']], [-7, -11, TSUKI]]),
  barin: hachi([3, -1, ['.oooo.', 'orrrro', '.oooo.']], [[-8, -15, BARIN]]),
  kin: hachi([4, -1, ['.yy.', 'yyyy', '.yy.']], 0, r => r.replaceAll('n', 'k')),
  izuna: hachi([1, -9, fuchi(['....y.....', '.y.yyy.y..', '.yyyyyyy..', '..yywyy...', '...yyy..w.', 'w.tyyyttt.', 'ttttttttt.', '.t.t..t.t.'])]),
  mokko: hachi([2, -6, fuchi(['..yyy...', '.yyyyyy.', 'yyoyyoyy', 'yyyooyyy', 'yyoyyoyy', '.yyyyyy.', '..yyyy..'])]),
  shaguma: [[[-4, -4, fuchi(KE(0))], [2, -1, fuchi(['y......y', 'yy.yy.yy', '.yryyry.', '.yyyyyy.', '..ytyt..'])]], [[-4, -4, fuchi(KE(1))]]],
};
// ゆかたの時のかみ。[前, うしろ, 湯の中]
const mage = (a, z = []) => [[[4, -a.length + 1, a], ...z], [[4, -a.length + 1, a]], [[4, -a.length + 1, a], ...z]], SAKA = [[3, 0, ['oooooo', 'ssssss', 'sssssss', 'sssssss']]];
const ZUKIN = [[[-1, -1, ['....oooooo....', '...otttttto...', '..otttttttto..', '.ottttttttttto', '.otttttttttto.', '.otto......oto', '.otto......oto', '.ottt......oto', '.otttt....otto', '.ottttttttttto', 'otttttttttttto', '.ooottttttooo.', '....oooooo....']]], [[-1, -1, ['....oooooo....', '...otttttto...', '..otttttttto..', '.otttttttttto.', '.otttttttttto.', '.otttttttttto.', '.otttttttttto.', '.otttttttttto.', '.otttttttttto.', '.otttttttttto.', 'otttttttttttto', 'otttttttttttto', '.otttttttttto.', '..oottttttoo..', '....oooooo....']]], [[-1, -1, ['....oooooo....', '...otttttto...', '..otttttttto..', '.ottttttttttto', '.otttttttttto.', '.otto......oto', '.otto......oto', '.ottt......oto', '.otttt....otto']]]];
Object.assign(HAIR, { mage: mage(['.oo.', 'ohho', 'ohho', '.rr.'], SAKA), chasen: mage(['h..h.', 'hh.hh', 'ohhho', '.oho.', '.rrr.'], SAKA), usui: mage(['.oo.', 'ohho', '.rr.'], SAKA), bozu: [[[0, 0, ['...oooooo...', '..osssttso..', '.osssssssso.', '.osssssssso.', '.osssssssso.', '.ossssssss..']]], [[0, 0, ['...oooooo...', '..osssssso..', '.osssssssso.', '.osssssssso.', '.osssssssso.', '.osssssssso.', '.osssssssso.', '.oosssssso..']]], [[0, 0, ['...oooooo...', '..osssttso..', '.osssssssso.', '.osssssssso.', '.osssssssso.', '.ossssssss..']]]], zukin: ZUKIN });
// 顔。いつでも見える。体の絵の目は x 5 と 9、口は 5
const KAO = {
  katame: [[4, 6, ['ss']], [4, 7, ['ee']]], kuchi: [[4, 5, ['hh.hh']], [4, 8, ['hh.hh']], [5, 10, ['hh']]], hige: [[3, 5, ['hhh.hhh']], [3, 8, ['hhhhhhh', 'hhmmmhh', '.hhhhh.', '..hhh..']]],
  maru: [[1, 6, ['os', 'os', 'oq']], [10, 6, ['o.', 'so', 'qo']], [3, 9, ['ossmmsso', '.ohhhoo.']]], warai: [[4, 6, ['e.e.e.e']], [4, 7, ['.e...e.']], [4, 9, ['ommmo', '.shs.']]],
};
// 家紋。小さい絵は、ゆかたのせなか
const MON5 = { mokko: ['.ttt.', 'tt.tt', 't.t.t', 'tt.tt', '.ttt.'], kiri: ['..t..', 't.t.t', '.ttt.', 'ttttt', 't.t.t'], aoi: ['tt.tt', 'tt.tt', '..t..', '.ttt.', '.ttt.'], hishi: ['..t..', '.t.t.', 't.t.t', '.t.t.', '..t..'], suzume: ['t...t', 'tt.tt', 'ttttt', '.ttt.', '..t..'], mitsubiki: ['.ttt.', 't.t.t', 't.t.t', 't.t.t', '.ttt.'] };
const inE = (x, y, a, b, r, s = r, t = 0) => { const u = (x - a) * Math.cos(t) + (y - b) * Math.sin(t), v = -(x - a) * Math.sin(t) + (y - b) * Math.cos(t); return (u / r) ** 2 + (v / s) ** 2 < 1; }, ringE = (x, y, r, w) => Math.abs(Math.hypot(x, y) - r) < w;
const SUZUME = ['...www..', '..wwwww.', '..ww.www', '.wwwwww.', 'wwwwwww.', 'ww.wwww.', '...www..', '...w.w..'];
const MON = {                                       // まん中が (0, 0)、はしが 12 の絵
  mokko: (x, y) => { const f = r => Math.min(...[0, 1, 2, 3, 4].map(i => Math.hypot(x - Math.sin(i * Math.PI * .4) * 6.2, y + Math.cos(i * Math.PI * .4) * 6.2))) < r || Math.hypot(x, y) < r + 1.4, l = Math.hypot(x, y); return f(5.2) && !f(3.5) || f(2.1) && l > 4.9 || l < 2.7; },
  kiri: (x, y) => { const m = Math.abs(x), leaf = (a, b, t) => inE(m, y, a, b, 5.2, 3.6, t); return (inE(x, y, 0, 4.6, 3.4, 6.4) || leaf(6.6, 3.2, -.5)) && !(m < .5 && y > 0) && !(Math.abs(m - 3.4) < .55) || m < .8 && y < 0 && y > -11 || [[0, -10], [2, -7.6], [2, -4.4]].some(([a, b]) => inE(m, y, a, b, 1.5)) || [[6, -6.6], [7.6, -4.2], [4.9, -3.6]].some(([a, b]) => inE(m, y, a, b, 1.35)); },
  aoi: (x, y) => ringE(x, y, 10.9, .9) || [0, 1, 2].some(i => { const a = i * Math.PI * 2 / 3, u = x * Math.cos(a) - y * Math.sin(a), v = -(x * Math.sin(a) + y * Math.cos(a)), m = Math.abs(u), leaf = r => inE(m, v, 1.7, 5.6, 2.7 - r, 3.3 - r, -.55) || m < 2.4 - r * 2 && v < 5 + r && v > 1.6 + m * .9 + r; return leaf(0) && !(m < .5 && v > 2.6 && v < 7.4); }),
  hishi: (x, y) => { const m = Math.abs(x) - 5.8, n = Math.abs(y) - 3.6; return Math.abs(x) / 11.8 + Math.abs(y) / 7.4 < 1 && Math.min(Math.abs(Math.abs(x) / 11.8 - Math.abs(y) / 7.4)) > .09 && m > -9 && n > -9; },
  suzume: (x, y) => { const l = Math.hypot(x, y), a = Math.atan2(y, x); return l < 11.8 && l > 8.8 + Math.abs(((a / Math.PI * 8 + 20.5) % 1) - .5) * 4 || SUZUME[Math.floor(y + 4)]?.[Math.floor(8 - Math.abs(x))] === 'w'; },
  mitsubiki: (x, y) => ringE(x, y, 10.7, 1.1) || Math.hypot(x, y) < 8.3 && (Math.abs(x) < 1.1 || Math.abs(Math.abs(x) - 5) < 1.1),
};
function monPic(c, k, col, bg) { const g = c.getContext('2d'), n = 24, z = c.width / n | 0; g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.fillStyle = col; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let v = 0; for (const a of [.25, .75]) for (const b of [.25, .75]) v += MON[k](x + a - 12, y + b - 12) ? 1 : 0; if (v > 1) g.fillRect(x * z, y * z, z, z); } }
// よろい。kusazuri(こしの板)は、糸の色と交ごに
BODY.yoroi = [['..onkkkkno..', '.nnokyykonn.', 'onnokkkkonno', 'onnonnnnonno', '.osobbbboso.', '..okokkoko..', '..onnnnnno..', '..obboobbo..'], ['..onkkkkno..', '.nnokkkkonn.', 'onnokrrkonno', 'onnonnnnonno', '.osobbbboso.', '..okokkoko..', '..onnnnnno..', '..obboobbo..'], 'b'];
const BU0 = KINDS.length;
KINDS.push(...BUSHO.map(b => ({ id: b.id, bu: b, body: 'yoroi', hair: b.mage, kao: b.kao, cols: [b.cols], sp: .82 }))); for (const b of BUSHO) WHOSE[b.id] = [1];
const isBu = g => g.kind >= BU0;
// 馬。b 体、d 体のかげ、m たてがみ、c くらの布
const UMA_T = ['......................oo.oo...', '.....................ombbbo...', '....................omdbbbbo..', '...................ommbbbebbo.', '..................ommbbbbbbbbo', '..................ommbbbbrrbqo', '.................ommbbbbo.ooo.', '...............ooommbbbbo.....', '...ooo.oooooooobmmmbbbbbo.....', '..omm.obbbccccccbmmbbbbo......', '.ommmobbbbccccccbbbbbbbo......', '.ommobbbbbcyccycbbbbbbbo......', '.ommobbbbbbbbbbbbbbbbbo.......', '.ommobbbbbbbbbbbbbbbbbo.......', '.omo.obbbbddddddddbbbo........'];
const UMA_A = [['.oo..obbbodooooooobbdo........', '.....obbo.odo...obbo.odo......', '.....obbo.odo...obbo.odo......', '.....obo..odo....obo.odo......', '.....obo..odo....obo.odo......', '.....oxo..oxo....oxo.oxo......'], ['.oo..obbbodoooooooobbdo.......', '....obbo...odo..obbo..odo.....', '...obbo....odo.obbo....odo....', '...obo....odo..obo.....odo....', '..obo.....odo..oxo....odo.....', '..oxo.....oxo..........oxo....'], ['.oo..obbbodooooooobbdo........', '.....oobbodo.....obbdoo.......', '......obbdo......oobbdo.......', '......odobbo......odobbo......', '.....odo..obo....odo..obo.....', '.....oxo..oxo....oxo..oxo.....']];
const UINK = 'obdmcyerqx', umaPal = b => { const [k, m, c] = b.uma, l = { o: '#3b2447', b: k, d: lighter(k, -.22), m, c, y: '#ffd23f', e: '#2b2433', r: '#e8503a', q: lighter(k, -.35), x: '#33263f' }; return [...UINK].map(q => l[q]); };
const umaArt = f => { const a = [...UMA_T, ...UMA_A[f]], H = a.length, l = []; a.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] !== '.') l.push([x - 13, H - 1 - y, UINK.indexOf(r[x])]); }); return { n: l.length, H, dx: Int8Array.from(l, q => q[0]), dy: Int8Array.from(l, q => q[1]), c: Uint8Array.from(l, q => q[2]) }; }, UMA = [0, 1, 2].map(umaArt);
