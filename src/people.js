// ---- お客さんの絵 ----
// 体(服) + 髪 + ぼうし + 持ち物 + しぐさ を文字の絵で重ね、1点ずつの並びにして覚えておく
const ART = {
  front: ['...oooooo...', '..ohhhhhho..', '.ohhhhhhhho.', '.ohhhhhhhho.', '.ohhsshssso.', '.ohssssssso.', '.ohssessseo.', '.oossesseo..', '..oqsssssq..', '...osmsso...', '..okkwwkko..', '.okkkkwkkko.', '.okokkkkoko.', '.osobbbboso.', '..oobbbboo..', '..okkkkkko..', '..okkkkkko..', '..okkkkkko..'],
  back: ['...oooooo...', '..ohhhhhho..', '.ohhhhhhhho.', '.ohhhhhhhho.', '.ohhhhhhhho.', '.ohhhhhhhho.', '.ohhhhhhhho.', '.oohhhhhhoo.', '..oohhhhoo..', '...ossso....', '..okkkkkko..', '.okkkkkkkko.', '.okokbbkoko.', '.osobbbboso.', '..oobbbboo..', '..okkkkkko..', '..okkkkkko..', '..okkkkkko..'],
  legs: [['...os..so...', '...gg..gg...'], ['...os.oo....', '...gg.......'], ['....oo.so...', '.......gg...']],
  bath: ['....tttt....', '...tttttt...', '..otrtttto..', '.ohhhhhhhho.', '.ohhsshssso.', '.ohsssssso..', '.ohseessee..', '.oosssssso..', '..oqssssqo..', '...osmsso...'],
  sit: ['..okkkkkkso.', '...oookkoso.', '......ooso..', '......gg....'],
};
const LOOK = [['#3f7fd0', '#ffd95e', '#4a3228'], ['#ef6a9e', '#7a4fb0', '#6d4230'], ['#4fae6d', '#e8503a', '#3a2a3a'], ['#f0922c', '#3f7fd0', '#8a5638'], ['#8a68c8', '#ffd95e', '#b9b4bb'], ['#f4f0e6', '#2f6fc4', '#3a2a3a'], ['#d8503a', '#fff0b8', '#5a3a28'], ['#3f9fb0', '#f0922c', '#2f2a3f'], ['#ffd95e', '#d8503a', '#8a5638'], ['#5a6472', '#ff93bd', '#d8d2cc'], ['#ffb0cf', '#4fae6d', '#4a3228'], ['#8cc456', '#7a4fb0', '#c98a50']];
// 体。[前, うしろ, 足の色]。上の10段は頭で、みんな同じ
const BODY = {
  yukata: [ART.front.slice(10), ART.back.slice(10), 's'],
  zubon: [['..okkkkkko..', '.okkkkkkkko.', '.okokkkkoko.', '.osokkkkoso.', '..oobbbboo..', '..obbbbbbo..', '..obboobbo..', '..obboobbo..'], 0, 'b'],
  hanzubon: [['..okkkkkko..', '.okkkkkkkko.', '.oookkkkooo.', '.osokkkkoso.', '..oobbbboo..', '..obbbbbbo..', '..obboobbo..', '..oss..sso..'], 0, 's'],
  shima: [['..okkkkkko..', '.owwwwwwwwo.', '.okokkkkoko.', '.osowwwwoso.', '..ookkkkoo..', '..obbbbbbo..', '..obboobbo..', '..obboobbo..'], 0, 'b'],
  suso: [['..okkkkkko..', '.okkkkkkkko.', '.oookkkkooo.', '.osobbbboso.', '..okkkkkko..', '.okkkkkkkko.', '.okkkkkkkko.', 'okkkkkkkkkko'], 0, 's'],
  taoru: [['..osssssso..', '.osssssssso.', '.osokkkkoso.', '.osokkkkoso.', '..ookkkkoo..', '..obbbbbbo..', '..okkkkkko..', '..okkkkkko..'], 0, 's'],
  sebiro: [['..okkwwkko..', '.okkkwrkkko.', '.okokwrkoko.', '.osokkrkoso.', '..okkkkkko..', '..obbbbbbo..', '..obboobbo..', '..obboobbo..'], ['..okkkkkko..', '.okkkkkkkko.', '.okokkkkoko.', '.osokkkkoso.', '..okkkkkko..', '..obbbbbbo..', '..obboobbo..', '..obboobbo..'], 'b'],
  happi: [['..okkwwkko..', '.okkkwwkkko.', '.okokwwkoko.', '.osokwwkoso.', '..okkwwkko..', '..obbbbbbo..', '..obboobbo..', '..obboobbo..'], ['..okkkkkko..', '.okkkkkkkko.', '.okokttkoko.', '.osokttkoso.', '..okkkkkko..', '..obbbbbbo..', '..obboobbo..', '..obboobbo..'], 'b'],
  ookii: [['..oookkwwkkooo..', '.okkkkkwkkkkkko.', 'okkkkkkkkkkkkkko', 'okkokkkkkkkkokko', 'okkokkkkkkkkokko', 'ossokkkkkkkkosso', '.ooobbbbbbbbooo.', '..okkkkkkkkkko..', '..okkkkkkkkkko..', '..okkkkkkkkkko..'], ['..oookkkkkkooo..', '.okkkkkkkkkkkko.', 'okkkkkkkkkkkkkko', 'okkokkkkkkkkokko', 'okkokkkkkkkkokko', 'ossokkkbbkkkosso', '.ooobbbbbbbbooo.', '..okkkkkkkkkko..', '..okkkkkkkkkko..', '..okkkkkkkkkko..'], 's'],
};
// 重ねる絵 [左のはし, 上からの段, 絵]。前, うしろ, 湯の中 の3つ。'_' は消す
const twin = (l, y, a, r = l) => [[l, y, a], [r, y, a.map(q => [...q].reverse().join(''))]];
const HAIR = {
  bald: [[[0, 0, ['...oooooo...', '..osssttso..', '.osssssssso.', '.osssssssso.', '.ohssssssho.', '.ohssssssho.']], [3, 8, ['ohhhho.', '.ohhho.']]], [[0, 0, ['...oooooo...', '..osssssso..', '.osssssssso.', '.osssssssso.', '.ohhsssshho.']]], [[0, 3, ['.osssssssso.', '.ohssssssho.']], [3, 8, ['hhhhh', '.hhh.']]]],
  bun: [[[3, -4, ['.oooo.', 'ohhhho', 'ohhhho', '.ohho.']]], 0, [[3, -4, ['.oooo.', 'ohhhho', 'ohhhho', 'ohhhho']]]],
  long: [twin(0, 4, ['oh', 'oh', 'oh', 'oh', 'oh', 'ohh', 'ohh', 'ohh', 'ohh', '.oo'], 9).map(([x, y, a], i) => i ? [x, y, a.map(q => q.padStart(3, '.'))] : [x, y, a]), [[0, 7, ['.ohhhhhhhho.', '.ohhhhhhhho.', '.ohhhhhhhho.', '.ohhhhhhhho.', '.ohhhhhhhho.', '.ohhhhhhhho.', '.ohhhhhhhho.', '..oohhhhoo..']]], [[3, -4, ['.oooo.', 'ohhhho', 'ohhhho', 'ohhhho']]]],
  moko: [[[-2, -3, ['.....oooooo.....', '...oohhhhhhoo...', '..ohhHhhhHhhho..', '.ohhhhhhhhhhhho.', 'ohhHhhhhHhhhhhho', 'ohhhhhHhhhhhHhho', 'ohhhhhhhhhhhhhho', 'ohhhh.......hhho', 'ohHhh.......hHho', 'ohhhh.......hhho', 'ohhhh......hhhho', '.ohho......ohho.', '..oo........oo..']]], [[-2, -3, ['.....oooooo.....', '...oohhhhhhoo...', '..ohhHhhhHhhho..', '.ohhhhhhhhhhhho.', 'ohhHhhhhHhhhhhho', 'ohhhhhHhhhhhHhho', 'ohhhhhhhhhhhhhho', 'ohhHhhhhhHhhhhho', 'ohhhhhHhhhhhhhho', 'ohhhhhhhhhHhhhho', 'ohhhHhhhhhhhhhho', '.ohhhhhhhhhhhho.', '..oooohhhhoooo..']]], twin(-2, 3, ['.oohh', 'ohhhh', 'ohHhh', 'ohhhh', '.ohho', '..oo.'], 9)],
  futa: [twin(-3, 3, ['.ooor', 'ohhor', 'ohhho', 'ohhho', '.ohho', '.oho.', '..o..'], 10), 0, twin(-3, 3, ['.ooor', 'ohhor', 'ohhho', '.oho.', '..o..'], 10)],
  hige: [[[2, 7, ['h.......h', 'ohhhhhhho', 'ohhmmhho.', '.oohhoo..']]], [], [[3, 7, ['h....h', 'hhhhhh', '.hmmh.']]]],
};
// もこもこのかみは、花をつけた人と、ひげの人
HAIR.mokohana = [[...HAIR.moko[0], [10, -3, ['.r.', 'rar', '.r.']]], HAIR.moko[1], [...(HAIR.moko[2] || HAIR.moko[0])]]; HAIR.mokohige = [[...HAIR.moko[0], ...HAIR.hige[0]], HAIR.moko[1], [...(HAIR.moko[2] || HAIR.moko[0]), ...HAIR.hige[2]]];
const HAT = {
  mugi: [[[-2, -3, ['.....oooooo.....', '....oaaaaaao....', '...oaaaaaaaao...', '...orrrrrrrro...', '.oooaaaaaaaaooo.', 'oaaaaaaaaaaaaaao', '.oooooooooooooo.']]], 0],
  cap: [[[0, 0, ['...oooooo...', '..occcwwco..', '.occccccccoo.', '.ooooocccccco', '......oooooo.']]], [[0, 0, ['...oooooo...', '..occcccco..', '.occcccccco.', '.oooooooooo.']]]],
  beret: [[[0, -2, ['.....oo.....', '...occccoo..', '.occcccccco.', 'occcccccccco', '.oooooooooo.']]], 0],
  megane: [[[4, 5, ['iii.iii', 'ieiiiei']]], []],
};
// 持ち物 [前の下に重ねる, 前の上, うしろの下, うしろの上]。段は足もとから数える(マイナス)か、上から数える
const ITEM = {
  tsue: [[], [[10, -11, ['.oo..', 'oggo.', 'soogg', '...go', '...go', '...go', '...go', '...go', '...go', '...go', '...go', '...o.']]]],
  furoshiki: [[[-4, 9, ['...oo.', '..onno', '.onnnn', 'onwnnn', 'onnnwn', 'onwnnn', '.onnnn', '..oooo']]], [[4, 10, ['nnn', '.n.']]], [], [[1, 9, ['...onno...', '..oonnoo..', '.onnnnnno.', 'onwnnnwnno', 'onnnwnnnno', 'onwnnnwnno', '.onnnnnno.', '..oooooo..']]]],
  ryukku: [[[-3, 8, ['.oooo', 'oyyyy', 'oyyyy', 'onnnn', 'onnnn', 'opppn', 'opppn', 'onnnn', '.oooo']]], [[3, 10, ['n....n', 'n....n', 'n....n']]], [], [[1, 8, ['.oooooooo.', 'oyyyyyyyyo', 'oooooooooo', 'onnnnnnnno', 'onppppppno', 'onppwwppno', 'onppppppno', 'onnnnnnnno', '.oooooooo.']]]],
  kaban: [[], [[11, -12, ['.oooo.', '.o..o.', '.o..o.', '.o..o.', 'oooooo', 'onwnno', 'onwnno', 'onwnno', 'onwnno', 'onwnno', 'oooooo', '.x..x.']]]],
  shorui: [[], [[9, -8, ['.oooo.', 'oo..oo', 'oggggo', 'oggygo', 'oggggo', 'oooooo']]]],
  kamera: [[], [[2, 9, ['x......x', '.x....x.', '.xxxxxx.', '.xxuuxy.', '.xxuuxx.']]], [], [[3, 9, ['x....x', '.x..x.']]]],
  ahiru: [[], [[7, 9, ['.ooo..', 'oyyyo.', 'oyxyrr', 'oyyyo.', 'yyyyyo', 'oyyyyo', '.oooo.']]]],
  ami: [[], [[9, -25, ['.iiiii.', 'iw.w.wi', 'i.w.w.i', 'iw.w.wi', '.iw.wi.', '..iii..', '...g...', '...g...', '...g...', '...g...', '...g...', '...g...', '...g...', '...g...', '...g...', '...g...', '...g...', '..sg...', '...g...', '...g...', '...g...']]]],
  omiyage: [[], [[-4, -9, ['.ooo.', 'o...o', 'orrro', 'orwro', 'orrro', 'ooooo']]]],
  taoru: [[], [[2, 9, ['..tttt..', '.tt..tt.', '.t....t.', '.t....t.']]], [], [[2, 9, ['.tttttt.', '.tttttt.']]]],
};
// しぐさ。2こまずつ
const R1 = ['.os', '.os', 'oko', 'oko', 'oko', 'ok.'], noArm = [9, 11, ['o_', 'o_', 'o_']], eyes = [3, 6, ['ssoosso']];
const ACT = {
  teofuru: [[noArm, [10, 4, R1]], [noArm, [11, 4, ['.os', 'os.', 'oko', 'oko', 'ko.', 'k..']]]],
  nobi: [[noArm, [1, 11, ['_o', '_o', '_o']], [10, 1, ['oso', 'oko', 'oko', 'oko', 'oko', 'oko', 'oko', 'oko', 'ko.', 'k..']], [-1, 1, ['oso', 'oko', 'oko', 'oko', 'oko', 'oko', 'oko', 'oko', '.ok', '..k']], eyes], [noArm, [1, 11, ['_o', '_o', '_o']], [10, -1, ['.oso', '.oko', '.oko', 'oko.', 'oko.', 'oko.', 'oko.', 'oko.', 'oko.', 'oko.', 'ko..', 'k...']], [-2, -1, ['oso.', 'oko.', 'oko.', '.oko', '.oko', '.oko', '.oko', '.oko', '.oko', '.oko', '..ok', '...k']], eyes]],
  gyunyu: [[noArm, [9, 8, ['.ooo.', '.oto.', 'otato', 'osato', 'ksooo', 'ko...']], [0, 11, ['ok_', 'k_o', 'oko', '.o_']]], [noArm, [7, 3, ['....ooo', '..ootto', '.ottaao', 'otttao.', '.ootos.', '...oko.', '..oko..', '..ko...']], [0, 11, ['ok_', 'k_o', 'oko', '.o_']], eyes]],
  mizu: [[noArm, [8, 9, ['.ouuo', '.ouuo', 'ksoo.', 'ko...']]], [noArm, [6, 6, ['.ouuo', '.ouuo', 'ssoo.', '.oko.', '..oko', '..ko.']], eyes]],
  nomu: [[noArm, [8, 7, ['..oo.', '.oyyo', '.orro', 'ksyyo', 'kooo.']]], [noArm, [6, 4, ['..ooo.', '.oyryo', 'oyryo.', 'soyo..', '.oko..', '..oko.', '..ko..']], eyes]],
  osu: [[noArm, [9, 9, ['ooo..', 'kkkso', 'kkoo.', 'oo...']]], [noArm, [9, 8, ['..oo.', 'okkso', 'kkoo.', 'oo...']]]],
  uchiwa: [[noArm, [10, 2, ['..ooooo.', '.onntnno', '.ontntno', '.ontntno', '.onnanno', '..ooaoo.', '...sa...', '..ko....', '.ko.....']]], [noArm, [10, 5, ['..ooooo.', '.onntnno', '.ontntno', '.ontntno', '.onnanno', '..ooaoo.', '.ksa....']]]],
  shashin: [[noArm, [1, 11, ['_o', '_o', '_o']], [2, 4, ['oxxxxxxo', 'sxiuuixs', 'sxiuuixs', 'oxxxxxxo', 'k......k', 'ok....ko', '.k....k.']]], 0],
  hanami: [[noArm, [4, 12, ['kssk', 'okko']]], [noArm, [4, 11, ['kssk', 'okko']]]],
  sora: [[[1, 3, ['ohhsshssso', 'ohssessseo', 'oqsssssqo.', 'ohsssmsso.', '.ossssso..', '..ossso...']], noArm, [9, 10, ['kooss', 'kkkko', 'ooo..']]], 0],
  pon: [[noArm, [10, 7, ['....oo.', '...orro', '...orro', '..ogoo.', 'oos....', 'kko....']]], [noArm, [10, 9, ['.....oo.', '....orro', 'kkosgrro', 'ooo..oo.']]]],
  dry: [[noArm, [10, 2, ['.oooo', 'orrrr', 'orrro', '.oro.', '.kso.', 'kko..', 'ko...']]], [noArm, [10, 1, ['.oooo', 'orrrr', 'orrro', '.oro.', '.kso.', '.ko..', 'kko..', 'ko...']]]],
  momu: [[noArm, [6, 11, ['ooooo..', 'kkkkso.', 'ooooso.', '...oo..']]], [noArm, [6, 12, ['ooooo...', 'kkkkkso.', 'oooooso.', '....oo..']]]],   // 台の人を、両手でおす
  yomu: [[noArm, [1, 11, ['_o', '_o', '_o']], [0, 10, ['.ooooo.ooooo', 'orrrrrorrrrro', 'oryyrrorrrrro', 'orrrrrorrrrro', '.sooooooooso.']]], [noArm, [1, 11, ['_o', '_o', '_o']], [0, 10, ['.ooooo.ooooo', 'offfffofffffo', 'offfffofwwffo', 'offfffofffffo', '.sooooooooso.']]]],
  tabe: [[[2, 11, ['orrrrro', '.orrro.', '..ooo..']], [8, 7, ['...gg', '..gg.', '.osg.', 'osso.', 'oko..']]], [[2, 11, ['orrrrro', '.orrro.', '..ooo..']], [6, 6, ['...gg', '..gg.', 'wsso.', 'oko..', '.ko..']]]],
  asobu: [[noArm, [9, 9, ['ooo..', 'kkkso', 'kkoo.', 'oo...']]], [noArm, [9, 7, ['...oo', '.okso', 'okko.', 'koo..']]]],
  utsu: [[noArm, [8, 3, ['.......oo', '.....ooxo', '...ooggo.', '..osggo..', '.okoso...', 'okkko....', 'okko.....']]]],
  kohi: [[[4, 11, ['owwo', 'owwo', '.oo.']]], [[6, 7, ['.owwo', '.owwo', 'ssoo.']], eyes]],
  macha: [[[3, 11, ['offffo', 'oxxxxo', '.oooo.']]], [[3, 7, ['.oooo.', 'oxxxxo', 'sxxxxs', '.oooo.']], eyes]],
  bikkuri: [[noArm, [1, 11, ['_o', '_o', '_o']], [10, 4, R1], [-1, 4, R1.map(q => [...q].reverse().join(''))], [5, 8, ['mm', 'mm']]], [noArm, [1, 11, ['_o', '_o', '_o']], [11, 5, R1], [-2, 5, R1.map(q => [...q].reverse().join(''))], [5, 8, ['mm', 'mm']]]],
  ocha: [[[4, 11, ['offo', 'offo', '.oo.']]], [[6, 7, ['.offo', '.offo', 'ssoo.']], eyes]],
};
ACT.yomus = ACT.yomu; const SIT = new Set(['sit', 'washsit', 'dry', 'yomus', 'tabe', 'kohi', 'macha']), LIE = new Set(['ne', 'nete', 'neyomu', 'fuse']), AO = new Set(['ne', 'nete']), UPACT = { momu: [noArm, [10, 10, ['oo..', 'kkso', 'ooso']]], yomu: [], yomus: [], tabe: [], kohi: [], macha: [], hanami: [], bikkuri: [noArm, [1, 11, ['_o', '_o', '_o']], [10, 4, R1], [-1, 4, R1.map(q => [...q].reverse().join(''))]] };
// 持ち帰りの店で買った物。食べながら歩く。[ソフトクリーム、まんじゅう、かき氷、たい焼き、あま酒、フライドポテト] の、へっていく絵。extra の 'P' + 種類 + へりぐあい + 口に運ぶ時は1
const FOOD = [[['..oo..', '.owwo.', 'owwwwo', 'owwwwo', '.oaao.', '.oaao.'], ['.oooo.', 'owwwwo', '.oaao.', '.oaao.'], ['.oooo.', '.oaao.', '.oaao.']], [['.oooo.', 'ogwwgo', 'oggggo', 'oggggo'], ['..ooo.', '.oxxgo', '.oxggo', 'oggggo'], ['...oo.', '..oxgo', '..oggo']], [['..oo..', '.orro.', 'orrrro', 'owwwwo', 'ouuuuo', '.ouuo.'], ['..oo..', '.orro.', 'owwwwo', 'ouuuuo', '.ouuo.'], ['.oooo.', 'orwwro', 'ouuuuo', '.ouuo.']],
  [['..oooo.oo', '.oaaaaoao', 'oaxagaaao', 'oaaagaaao', '.oaaaaoao', '..oooo.oo'], ['.ooo.oo', 'oaaaoao', '.oagaao', '.oagaao', 'oaaaoao', '.ooo.oo'], ['..oo', 'ooao', 'oaao', 'oaao', 'ooao', '..oo']],
  [['..t...', '...t..', 'oooooo', 'oattao', 'oiiiio', 'ouuuuo', 'otttto', '.oooo.'], ['.t....', 'oooooo', 'oaaaao', 'oiiiio', 'ouuuuo', 'otttto', '.oooo.'], ['oooooo', 'otttto', 'oiiiio', 'ouuuuo', 'otttto', '.oooo.']],
  [['.o..o.', 'oyooyo', 'oyayyo', 'oyayao', 'otutuo', 'otutuo', '.oooo.'], ['...oo.', '.ooyyo', 'otutuo', 'otutuo', '.oooo.'], ['.oooo.', 'otuyto', 'otutuo', '.oooo.']]];
const foodAct = ([k, s, b]) => { const f = FOOD[k][s]; return +b ? [noArm, [7, 7 - f.length, [...f, '...sso', '...oko', '..oko.', '..ko..']], eyes] : [noArm, [9, 12 - f.length, [...f, 'ksoo..', 'ko....']]]; };
// ねころんだ体。粒で作って、上から見た点の絵にする。ne はあおむけで足が手前(せなかを起こしたいす)、nete は平らな所であおむけ、neyomu はうつぶせで頭が手前(本を読む)、fuse はうつぶせで目をとじている。up はその反対
function lying(pose, up, frame, kid, big) {
  const g = new Map(), L = kid ? 13 : 17, R = big ? 6 : 4.4, l = [], ne = AO.has(pose), hira = pose === 'nete', put = (t, s, k, c) => l.push([up ? s : t, up ? -t : s, k, c]);
  for (let t = 3; t <= L; t++) { const a = ne ? t : -t, r = t < 6 ? R - .8 : t > L - 6 ? R - 1.2 : R, h = ne ? 4 : 5, base = hira ? -1 : ne ? -Math.min(7, Math.round(t * .8)) : 0, mid = t > (L >> 1) - 2 && t < (L >> 1) + 1; for (let s = -5; s <= 5; s++) for (let k = 0; k <= h; k++) if ((s / r) ** 2 + (k / (h + .6)) ** 2 <= 1) put(a, s, base + k, mid ? 'b' : 'k'); }
  for (const s of [-2, 2]) { const a = ne ? L + 1 : -L - 1; if (ne) for (let k = 0; k < 5; k++) for (const e of [0, 1]) put(a + (k > 3 ? 0 : e), s, (hira ? -1 : -7) + k, 's'); else { const h = pose === 'fuse' ? 3 : frame === (s > 0 ? 1 : 0) ? 8 : 5; for (let k = 2; k <= h; k++) for (const e of [0, 1]) put(a + e, s, k, k > h - 2 ? 's' : 'k'); } }
  l.sort((p, q) => p[0] + p[1] + p[2] - q[0] - q[1] - q[2]); for (const [i, j, k, c] of l) g.set((Math.floor((i + j) / 2) - k) * 100 + i - j, c); const key = [...g.keys()]; for (const k of key) for (const e of [1, -1, 100, -100]) if (!g.has(k + e)) g.set(k + e, 'o'); return g;
}
const UPSHOT = [[9, 11, ['o_', 'o_', 'o_']], [1, 11, ['_o', '_o', '_o']], [9, -2, ['.so', '.so', 'oko', 'oko', 'oko', 'oko', 'oko', 'oko', 'oko', 'oko', 'oko', 'ok.', 'k..']], [0, -2, ['os.', 'os.', 'oko', 'oko', 'oko', 'oko', 'oko', 'oko', 'oko', 'oko', 'oko', '.ko', '..k']], [2, -4, ['oxxxxxxo', 'oxuuuuxo', 'oxuuuuxo', 'oxxxxxxo']]];
const KINDS = [
  { id: 'yukata', body: 'yukata', cols: LOOK, sp: 1, hairs: [0, 'bun', 'bun', 0, 'bun', 0, 0, 0, 'bun', 0, 'long', 0], kidToo: 1 },
  { id: 'tsue', body: 'yukata', hair: 'bald', item: 'tsue', sp: .62, cols: [['#8a6a45', '#f0d9a0', '#eef1f5'], ['#5f7f6a', '#e8c25a', '#eef1f5']] },
  { id: 'furoshiki', body: 'yukata', hair: 'bun', item: 'furoshiki', sp: .7, cols: [['#a77fc4', '#fff0b8', '#d9d4e2', '#3f9a5f'], ['#d98a9e', '#fff0b8', '#e6e1ea', '#7a4fb0']] },
  { id: 'ryukku', body: 'hanzubon', hairs: [0, 'long'], hat: 'cap', item: 'ryukku', sp: 1.12, cols: [['#ffd23f', '#3f7fd0', '#5a3a28', '#e8503a', '#ff8f6a', '#e8503a'], ['#7fd0f0', '#8a6a45', '#3a2a3a', '#3f9a5f', '#7ccf8f', '#ffb03a']] },
  { id: 'mugi', body: 'suso', hair: 'long', hat: 'mugi', item: 'kaban', sp: .95, cols: [['#8fd0f5', '#ffffff', '#7a4a28', '#ff7fa0'], ['#ffe08a', '#ffffff', '#4a3228', '#5fb8c4']] },
  { id: 'kamera', body: 'zubon', hairs: [0, 'long'], hat: 'beret', item: 'kamera', sp: 1, cols: [['#e8d2a0', '#4b5876', '#5a3a28', 0, 0, '#c2324f'], ['#a9c98a', '#6a5a4a', '#3a2a3a', 0, 0, '#3f5fa8']] },
  { id: 'ookii', body: 'ookii', hair: 'hige', sp: .82, cols: [['#2f9a8c', '#ffd23f', '#3a2a3a'], ['#e8824a', '#fff0b8', '#6d4230']] },
  { id: 'sebiro', body: 'sebiro', hat: 'megane', item: 'shorui', sp: 1.2, cols: [['#5a6c96', '#434f70', '#2f2a3f'], ['#8d8577', '#6a6358', '#5a3a28']] },
  { id: 'moko', body: 'shima', hairs: ['mokohana', 'mokohige'], sp: 1.04, cols: [['#e8503a', '#3f6fb8', '#e8903a'], ['#3f9a8a', '#7a5a45', '#5a3558']] },
  { id: 'nagai', body: 'suso', hair: 'long', sp: .9, cols: [['#c23a5a', '#ffd95e', '#2f2a4f'], ['#4f6fc0', '#ffffff', '#8a5638']] },
  { id: 'futa', kid: 1, body: 'suso', hair: 'futa', item: 'ahiru', sp: 1.6, cols: [['#ff9cc4', '#ffffff', '#8a5638'], ['#b79cf0', '#ffffff', '#3a2a3a']] },
  { id: 'ami', kid: 1, body: 'hanzubon', hat: 'cap', item: 'ami', sp: 1.7, cols: [['#ffffff', '#58ad4c', '#4a3228', 0, 0, '#3f7fd0'], ['#ffb03a', '#4f6fc0', '#5a3a28', 0, 0, '#58ad4c']] },
  { id: 'staff', body: 'happi', sp: 1, cols: [['#3f6fc0', '#434f70', '#3a2a3a'], ['#c2476a', '#5a4a66', '#4a3228'], ['#3f8a72', '#434f70', '#3a2a3a']], hairs: [0, 'bun', 'bun'] },   // 宿の人。お客さんとしては来ない
];
const STAFF = KINDS.length - 1;   // このあとに、戦国武将がつづく(busho.js)
// 男湯と女湯のどちらに入る人か。[1 男湯、2 女湯、0 どちらでも] を、種類ごとに見た目の番号のじゅんで持つ。画面には出さない。子どもは、どちらでもよい。
// 見た目とそろえる: 2 の人は、かみをまとめるか(bun)、長くするか(long)、花をつける(mokohana)。1 の人には、そのかみを使わない
const WHOSE = { yukata: [1, 2, 2, 1, 2, 1, 1, 1, 2, 1, 2, 1], tsue: [1, 1], furoshiki: [2, 2], ryukku: [1, 2], mugi: [2, 2], kamera: [1, 2], ookii: [1, 1], sebiro: [1, 1], moko: [2, 1], nagai: [2, 2], staff: [0, 0, 0] }, whose = g => g.kid || KINDS[g.kind].kid ? 0 : WHOSE[KINDS[g.kind].id][g.v] || 0;
const INKS = 'ohseqmkbwgtrnpcayuxiHfz', INN = ['#d6e5fb', '#2f6fc4'], OBI = k => parseInt(k[1], 16) > 14 && parseInt(k[3], 16) > 14 ? 0 : k, TOWEL = ['#fffaf0', '#bfe3f5'];
const colorsOf = (g, mode) => { const [k, b, h, n, p, c] = KINDS[g.kind].cols[g.v], bu = KINDS[g.kind].bu || KINDS[g.kind].ij, w = mode === 'yu' ? bu ? bu.yu : [INN[0], OBI(k) || b] : mode === 'wash' ? TOWEL : [k, b]; return { o: '#3b2447', h, s: '#ffd9b5', e: '#4a2f3a', q: '#ff9d8f', m: '#d8604f', k: w[0], b: w[1], z: INN[1], w: mode === 'wash' ? '#ffd9b5' : '#ffffff', g: '#9c6236', t: '#ffffff', r: '#e8503a', n: n || '#ff8f5a', p: p || '#ffd95e', c: c || '#e8503a', a: '#f0cd7a', y: '#ffd23f', u: '#a9e6fb', x: '#33263f', i: '#7f8bb0', H: lighter(h, .22), f: '#4f9a5f' }; };
const pals = new Map(), palOf = (g, mode, v) => { const k = g.kind * 4096 + g.v * 128 + ({ yu: 1, wash: 2 }[mode] || 0) * 16 + v + 1; let l = pals.get(k); if (!l) { const c = colorsOf(g, mode); l = Uint32Array.from([...INKS], q => v < 0 ? C32(c[q]) : shade(C32(c[q]), v)); pals.set(k, l); } return l; };
const people = new Map();
// pose: 立つ・歩く 0〜2、'sit'、'wash'、'bath'、しぐさの名前。up はうしろ向き
function person(g, mode, pose, frame = 0, up = false, extra = '') {
  const K = KINDS[g.kind], kid = K.kid || g.kid ? 1 : 0, hv = K.hairs ? K.hairs[g.v] : K.hair, key = [g.kind, K.hairs ? hv : '', kid, mode, pose, frame, up ? 1 : 0, extra].join(); let s = people.get(key); if (s) return s;
  const own = mode === 'own', bu = K.bu, gear = mode !== 'wash' && !(mode !== 'own' && pose === 'bath'), big = K.body === 'ookii', body = BODY[big ? 'ookii' : own ? K.body : mode === 'wash' && !['wash', 'washsit'].includes(pose) ? 'taoru' : 'yukata'], bath = pose === 'bath', side = bath ? 2 : up ? 1 : 0, grid = new Map(), OX = big ? 2 : 0;
  let rows; const lie = LIE.has(pose); if (bath) rows = ART.bath; else {
    const torso = (up && body[1] || body[0]).map((r, i) => mode === 'yu' ? r.replaceAll('w', 'z') : big && mode === 'wash' && !['wash', 'washsit'].includes(pose) ? [...r].map((c, x) => 'kw'.includes(c) && (i < 3 || i < 6 && (x < 4 || x > 11)) ? 's' : c).join('') : r), head = (up ? ART.back : ART.front).slice(0, 10).map(r => big ? '..' + r + '..' : r), sit = SIT.has(pose), legCh = own || big ? body[2] : 's', pad = r => big ? '..' + r + '..' : r;
    rows = [...head, ...torso]; if (sit) rows = [...rows.slice(0, big ? 17 : 15), ...ART.sit.map(r => pad(legCh === 'b' ? r.replaceAll('k', 'b') : r))]; else if (pose === 'wash') rows = [...rows.slice(0, 15), '..okkkkkko..']; else if (pose === 'uma') rows = [...rows.slice(0, 15), '..nknknknk..', '..okkkkko...', '..obkkkko...', '...obbbo....', '....ogggo...']; else rows = [...rows, ...ART.legs[pose === 'walk' ? frame : 0].map(r => pad(legCh === 'b' ? r.replaceAll('s', 'b') : r))];
    if (kid) rows = rows.filter((_, i) => i !== 11 && (sit || i !== 15 && i !== 16));
  }
  if (lie) rows = rows.slice(0, 10);
  const H = lie ? AO.has(pose) ? 10 : 11 : rows.length, put = (x, y, art) => art.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const c = r[i]; if (c === '.') continue; const k = (y + j + 40) * 64 + x + i + 20; if (c === '_') grid.delete(k); else grid.set(k, c); } }), all = l => { for (const [x, y, art] of l || []) put(x, y < -4 && !bath ? H + y : y, art); };
  const flat = lie && lying(pose, up, frame, kid, big), lay = () => { for (const [k, c] of flat) { const x = ((k % 100) + 150) % 100 - 50, y = (k - x) / 100; grid.set((H - 1 + y + 40) * 64 + x + 26, c); } }; if (lie && AO.has(pose) === up) lay();
  const face = l => l && (l[side] || l[0]) || [], it = lie ? null : gear && !['sit', 'wash', 'washsit', 'bath'].includes(pose) ? ITEM[K.item] : gear && pose === 'sit' && ['ryukku', 'kamera', 'furoshiki'].includes(K.item) ? ITEM[K.item] : null, food = pose === 'walk' && /P(\d\d\d)/.exec(extra), act = ACT[pose] || food && [foodAct(food[1])], bag = extra.includes('b') ? ITEM.omiyage : null, tw = !lie && extra.includes('t') ? ITEM.taoru : null;
  const handy = act && ['kaban', 'shorui', 'tsue', 'ahiru', 'ami', 'shaku'].includes(K.item) ? null : it;    // 手を使うしぐさの間は、手の物をしまう
  if (handy) all(up ? handy[2] : handy[0]); put(-OX, 0, rows); if (tw) all(up ? tw[3] : tw[1]); if (!(bu && own && !bath)) all(HAIR[hv] && face(HAIR[hv])); if ((bu || K.ij) && !(up && !bath) && !(lie && !AO.has(pose))) all(KAO[K.kao]); if (bu && own && !bath && !lie) for (const q of KABUTO[bu.kabuto][up ? 1 : 0]) put(...q); if (bu && own && !bath && !lie && bu.sou) for (const q of SOU[bu.sou][up ? 1 : 0]) put(...q); if (bu && mode === 'yu' && up && !lie && !bath) all([[3, 11, MON5[bu.mon]]]); if (gear && !bath && pose !== 'wash') all(HAT[K.hat] && face(HAT[K.hat]));
  if (lie) { if (AO.has(pose) !== up) lay(); if (AO.has(pose) && !up) all([eyes]); if (pose === 'fuse' && !up) all([eyes]); if (pose === 'neyomu' && !up) all([[1, 8, ACT.yomu[0][2][2]]]); }
  if (act) all((up && pose === 'shashin' ? UPSHOT : up && UPACT[pose] || act[frame] || act[0]).map(([x, y, a]) => big && a[0].includes('_') ? x > 5 ? [11, 12, ['ko_', 'o__', 'o__', 'o__']] : [-2, 12, ['_ok', '__o', '__o', '__o']] : [big && a[0].length < 5 ? x > 8 ? x + 1 : x < 2 ? x - 1 : x : big && x > 8 ? x + 2 : x, kid && y > 10 ? y - 1 : y, a])); if (handy) all(up ? handy[3] || handy[1] : handy[1]); if (bag && !act) all(bag[1]);
  if (pose === 'sit' && extra.includes('o')) all(ACT.ocha[frame]);
  const l = [...grid.entries()], n = l.length; s = { n, H, dx: new Int8Array(n), dy: new Int8Array(n), c: new Uint8Array(n) }; l.forEach(([k, c], i) => { s.dx[i] = (k & 63) - 26; s.dy[i] = H - 1 - ((k >> 6) - 40); s.c[i] = INKS.indexOf(c); }); people.set(key, s); return s;
}
const headH = g => { const K = KINDS[g.kind]; return (K.kid || g.kid ? 17 : K.body === 'ookii' ? 22 : 20) + 1; }, hatH = g => { const K = KINDS[g.kind]; if (K.bu) return g.uma ? 43 : g.yu || g.tw ? 25 : 33; const hv = K.hairs ? K.hairs[g.v] : K.hair; return headH(g) + (K.ij ? 6 : hv === 'bun' || hv === 'moko' || K.hat === 'mugi' ? 4 : 1); };
