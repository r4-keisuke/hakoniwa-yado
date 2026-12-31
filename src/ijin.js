// ---- 偉人 ----
// 武将とは別の、とくべつなお客さん。歩いて来て、ふつうの人と同じように湯に入る。ふやす時は IJIN に1人たすだけでよい。
// ★も、お客さんの人数の決まりもない。来やすくなる条件(jo)と、来た回数の数え方は、武将と同じ
// nani は、何をした人か。すがたがつたわっていない人は、その事も書く。waza は、その人だけのしぐさ { k しぐさ、say その時の言葉、fx まわりの人 }。aruku は、歩数を数えて歩く
// せりふは、このゲームのために新しく書いたもの。本人が言ったとつたわる言葉ではない(松尾芭蕉の俳句だけは、本人の作品)
const yukaN = c => () => [...S.floor].filter(f => f === c).length;
const IJIN = [
  { id: 'himiko', jo: { toki: 'asa' }, na: '卑弥呼', yomi: 'ひみこ', mon: 'ijhi', body: 'suso', hair: 'sage', hat: 'himiko', sei: 2, cols: ['#fff6e6', '#d8392f', '#2b2433', '#4fae6d', '#ffd23f', '#d8392f'], yu: ['#e85a4a', '#ffffff'], nani: ['1800年ほど前の女王。中国の古い本に出てくる', 'すがたは分からないので、絵はそうぞう'], waza: { k: 'kagami', say: '朝の光よ、かがみに集まれ', fx: 'shine' }, say: ['わたしは、ひみこ', '朝日が、気持ちよいな', 'かがみを、みがいておこう', '湯気が、雲のようじゃ', 'この国は、へいわじゃな'] },
  { id: 'taishi', jo: { n: 5, pic: { t: 'bench', r: 0, c: 0 }, f: o => o.t === 'bench' }, na: '聖徳太子', yomi: 'しょうとくたいし', mon: 'ijhito', body: 'hou', hat: 'kanmuri', kao: 'hosohige', item: 'shaku', cols: ['#d0623a', '#7a4fb0', '#2b2433', '#ffffff'], yu: ['#a86ad0', '#ffffff'], nani: ['1400年ほど前に、国の決まりを作った人', '10人の話を一度に聞いたという話が、つたわっている'], waza: { k: 'kiku', say: 'みんなの話、ぜんぶ聞こえたよ', fx: 'hanasu' }, say: ['しょうとくたいしです', 'なかよくするのが、一番です', 'さあ、だれから話しますか', 'いすが多くて、助かります', '話し合って、決めましょう'] },
  { id: 'murasaki', jo: { n: 1, pic: { t: 'shi', k: 'manga', w: 3, d: 3, r: 0 }, f: o => o.k === 'manga' }, na: '紫式部', yomi: 'むらさきしきぶ', mon: 'ijfude', body: 'juni', hair: 'sage', kao: 'maro', sei: 2, cols: ['#9a5fc0', '#c2486a', '#2b2433', '#ffb0cf', '#8fc46a'], yu: ['#a77fc4', '#ffe08a'], nani: ['1000年ほど前に、「<ruby>源氏<rt>げんじ</rt></ruby>物語」という長い物語を書いた人'], waza: { k: 'kaku', say: '続きを、思いつきました', fx: 'note' }, say: ['むらさきしきぶと、申します', '本の多い宿は、よいですね', '月を見ると、書きたくなります', 'この湯の話も、書きましょう', 'つぎは、どんなお話かしら'] },
  { id: 'basho', jo: { n: 1, pic: { t: 'koi', r: 0, c: 0 }, f: o => o.t === 'koi' }, na: '松尾芭蕉', yomi: 'まつお ばしょう', mon: 'ijkaeru', body: 'haori', hair: 'bozu', hat: 'zukin2', kao: 'maroshiro', item: 'tsue', cols: ['#8a7a5a', '#c9b78a', '#d8d4da', '#6a5a4a', '#ffd95e', '#4a4048'], yu: ['#7a8f6a', '#f0e2c4'], nani: ['350年ほど前に、<ruby>俳句<rt>はいく</rt></ruby>を作った人。旅をして「おくのほそ道」を書いた'], waza: { k: 'tanzaku', say: '古池や かわず飛びこむ 水の音', fx: 'note' }, say: ['ばしょうと、申します', '旅のつかれが、とれますな', '一つ、できそうです', '水の音が、いいですな', 'さて、つぎはどこへ行こう'] },
  { id: 'hokusai', jo: { n: 1, pic: { t: 'taki', r: 0, c: 0 }, f: o => o.t === 'taki' }, na: '葛飾北斎', yomi: 'かつしか ほくさい', mon: 'ijyama', body: 'haori', hair: 'bozu', kao: 'maroshiro', cols: ['#3a5a8a', '#8fb4d8', '#e6e1ea', '#2f4a74'], yu: ['#2f6fc4', '#ffffff'], nani: ['200年ほど前の絵かき。<ruby>富士山<rt>ふじさん</rt></ruby>や、たきの絵が有名'], waza: { k: 'egaku', say: 'たきも湯気も、絵になるぞ！', fx: 'shine' }, say: ['おれは、ほくさい。絵かきだ', 'まだまだ、うまくなるぞ', 'ふじの山は、見えるかい？', '年をとっても、絵が大すきだ', '波の形は、おもしろいな'] },
  { id: 'tadataka', jo: { n: 60, pic: { yuka: 's' }, g: yukaN('s') }, na: '伊能忠敬', yomi: 'いのう ただたか', mon: 'ijashi', body: 'haori', hat: 'jin', kao: 'mayushiro', item: 'sokuryo', cols: ['#5a7a6a', '#a89a7a', '#9a949c', '#4a6458', '#ffd95e', '#b8925a'], yu: ['#4f8f7a', '#fff0b8'], nani: ['200年ほど前に、日本中を歩いてはかり、地図を作った人'], waza: { k: 'hakaru', say: '', aruku: 1 }, say: ['いのうただたかです', '同じ歩はばで、歩くのがこつ', 'よい道ですな。歩きやすい', '日本中を、歩きましたよ', '庭の地図も、作りましょう'] },
  { id: 'gennai', jo: { n: 1, pic: { t: 'jihan', r: 0, c: 0 }, f: o => o.t === 'jihan' }, na: '平賀源内', yomi: 'ひらが げんない', mon: 'ijden', body: 'haori', hair: 'mage', cols: ['#8a5a8a', '#d8c04a', '#2b2433', '#6a4070'], yu: ['#c08ad0', '#ffd23f'], nani: ['250年ほど前の発明家。電気の出る箱「エレキテル」を直した'], waza: { k: 'ereki', say: 'ごらんあれ、エレキテル！', fx: 'odoroki' }, say: ['げんないさんだよ！', 'この箱は、どう動くんだ？', '新しい物は、わくわくするね', '思いついたら、作ってみよう', 'しっぱいも、おもしろいよ'] },
  { id: 'ryoma', jo: { n: 1, pic: { t: 'tsubo', r: 0, c: 0 }, f: o => o.t === 'tsubo' }, na: '坂本龍馬', yomi: 'さかもと りょうま', mon: 'ijfune', body: 'haori', hair: 'bosa', cols: ['#4a4a5a', '#8a8f9a', '#3a2620', '#33333f'], yu: ['#4f7ac0', '#ffffff'], nani: ['160年ほど前、なかの悪い人たちを、なかよくさせて、新しい国作りを助けた人', '旅先で、<ruby>温泉<rt>おんせん</rt></ruby>にも入った'], waza: { k: 'sora', say: '海の向こうが、見たいぜよ！', fx: 'hello' }, say: ['りょうまじゃ！', 'ええ湯じゃのう！', '船で、遠くへ行きたいのう', 'みんな、なかようしようや', '日本は、まだまだ変わるぜよ'] },
  { id: 'yukichi', jo: { n: 1, pic: { t: 'gyu', r: 0, c: 0 }, f: o => o.t === 'gyu' }, na: '福沢諭吉', yomi: 'ふくざわ ゆきち', mon: 'ijhon', body: 'haori', cols: ['#3a4a5a', '#b0a48a', '#3a3038', '#2b3844'], yu: ['#5a6a8a', '#ffd95e'], nani: ['150年ほど前に、「学問のすすめ」を書き、学校を作った人'], waza: { k: 'yomu', say: '本を読むと、世界が広がるよ', fx: 'note' }, say: ['ゆきちです。こんにちは', '牛にゅうは、体にいいですよ', '学ぶのは、楽しいですね', '分からない事は、聞いてみよう', '友だちと、学ぶのもいいね'] },
  { id: 'soseki', jo: { n: 1, pic: { t: 'mochi', r: 0, c: 1 }, f: o => o.t === 'mochi' && o.c === 1 }, na: '夏目漱石', yomi: 'なつめ そうせき', mon: 'ijneko', body: 'sebiro', kao: 'hige8', item: 'neko', cols: ['#5a5058', '#44404a', '#2b2433'], yu: ['#6a7a9a', '#f4f0e6'], nani: ['120年ほど前の小説家。「<ruby>坊<rt>ぼ</rt></ruby>っちゃん」や、ねこの出てくる小説を書いた'], waza: { k: 'naderu', say: 'きみは、いつもついて来るね', fx: 'heart' }, say: ['そうせきです', 'あまい物には、目がなくてね', 'ねこも、湯気が好きらしい', 'この湯は、小説になるね', 'のんびりするのも、だいじだ'] },
  { id: 'noguchi', jo: { n: 1, pic: { t: 'mizu', r: 0, c: 0 }, f: o => o.t === 'mizu' }, na: '野口英世', yomi: 'のぐち ひでよ', mon: 'ijken', body: 'hakui', hair: 'mojya', kao: 'hige8', cols: ['#fffaf0', '#6a7080', '#33262a', '#d8d4e0'], yu: ['#5fb8a8', '#ffffff'], nani: ['100年ほど前のお医者さん。外国で、病気のもとを研究した'], waza: { k: 'kenbi', say: '小さな物も、よく見えるぞ', fx: 'ask' }, say: ['のぐちひでよです', '手をあらうのを、わすれずに', 'あきらめずに、続けよう', '湯の中には、何がいるかな', 'よくねて、よく学ぼう'] },
  { id: 'umeko', jo: { n: 1, pic: { t: 'shi', k: 'kafe', w: 3, d: 3, r: 0 }, f: o => o.k === 'kafe' }, na: '津田梅子', yomi: 'つだ うめこ', mon: 'ijume', body: 'skirt', hair: 'tabane', sei: 2, cols: ['#fff6ee', '#7a3a5a', '#3a2620', '#e87a9a'], yu: ['#f49ab8', '#ffffff'], nani: ['6さいでアメリカへ行って学び、女の人が英語を学ぶ学校を作った人'], waza: { k: 'teofuru', say: 'ハロー！ お元気ですか？', fx: 'hello' }, say: ['つだうめこです', 'いっしょに、英語を話しましょう', 'アメリカまで、船で行ったのよ', 'やってみたいことは、ある？', 'お茶も、いただきたいわ'] },
];
// 体。[前, うしろ, 足の色]
Object.assign(BODY, {
  haori: [['..okkwwkko..', '.okkbwwbkko.', '.okkbbbbkko.', '.osobnnboso.', '..okbbbbko..', '..okbbbbko..', '..obbbbbbo..', '..obboobbo..'], ['..okkkkkko..', '.okkkkkkkko.', '.okkknnkkko.', '.osokkkkoso.', '..okkkkkko..', '..okkkkkko..', '..obbbbbbo..', '..obboobbo..'], 's'],
  hou: [['..okkttkko..', '.okkkkkkkko.', 'okkkkkkkkkko', 'okkokbbkokko', 'ooookkkkoooo', '..okkkkkko..', '.okkkkkkkko.', '.owwwwwwwwo.'], 0, 'x'],
  juni: [['..okrwwrko..', '.okkprrpkko.', 'okkkkppkkkko', 'okkkkbbkkkko', 'onkkkkkkkkno', 'opnkkkkkknpo', 'owpnkkkknpwo', 'rwwpnkknpwwr'], ['..okkkkkko..', '.okkkkkkkko.', 'okkkkkkkkkko', 'okkkkkkkkkko', 'onkkkkkkkkno', 'opnkkkkkknpo', 'owpnkkkknpwo', 'rwwpnkknpwwr'], 'r'],
  hakui: [['..okkwwkko..', '.okkkirkkko.', '.okokirkoko.', '.osokirkoso.', '..okkikkko..', '..okkokkko..', '..okkokkko..', '..obboobbo..'], ['..okkkkkko..', '.okkkkkkkko.', '.okokkkkoko.', '.osokkkkoso.', '..onnnnnno..', '..okkkkkko..', '..okkokkko..', '..obboobbo..'], 'b'],
  skirt: [['..okknnkko..', '.okkkknkkko.', '.okokkkkoko.', '.osobbbboso.', '..obbbbbbo..', '..obbbbbbo..', '.obbbbbbbbo.', '.obbbbbbbbo.'], ['..okkkkkko..', '.okkkkkkkko.', '.okokkkkoko.', '.osobbbboso.', '..obbbbbbo..', '..obbbbbbo..', '.obbbbbbbbo.', '.obbbbbbbbo.'], 'x'],
});
{ const L = twin(0, 4, ['oh', 'oh', 'oh', 'oh', 'oh', 'ohh', 'ohh', 'ohh', 'ohh', 'ohh', 'ohh', 'oh.', 'oo.'], 9).map(([x, y, a], i) => i ? [x, y, a.map(q => q.padStart(3, '.'))] : [x, y, a]);
Object.assign(HAIR, {
  sage: [L, [[0, 7, [...Array(7).fill('.ohhhhhhhho.'), '..ohhhhhho..', '...oooooo...']]], HAIR.long[2]],
  bosa: [[[-1, -2, ['....oo..o.....', '...ohhooho.o..', '..ohhhhhhhoho.', '.ohhhhhhhhhho.', '.ohhhhhhhhhhho', '.ohhhhhhhhhho.']], [0, 6, ['oh', 'ho']], [10, 6, ['ho', 'oh']]], [[-1, -2, ['....oo..o.....', '...ohhooho.o..', '..ohhhhhhhoho.', '.ohhhhhhhhhho.']], [4, 6, ['ohho', 'ohho', 'ohho', '.oo.']]], [[-1, 0, ['....oo..o.....', '..ohhhhhhhoho.', '.ohhhhhhhhhho.']]]],
  mojya: [[[-1, -2, ['...oo.oo.oo...', '..ohhohhohho..', '.ohhHhhhhHhho.', 'ohhhhhHhhhhhho', 'ohHhhhhhhHhhho', '.ohhhhhhhhhho.', '.ohh......hho.']]], [[-1, -2, ['...oo.oo.oo...', '..ohhohhohho..', '.ohhHhhhhHhho.', 'ohhhhhHhhhhhho', 'ohHhhhhhhHhhho', 'ohhhhHhhhhhhho', '.ohhhhhhHhhho.', '.ohhHhhhhhhho.', '..ohhhhhhhho..', '...oooooooo...']]], [[-1, 1, ['..ohhohhohho..', '.ohhHhhhhHhho.', '.ohhhhhhhhhho.', '.ohh......hho.']]]],
  tabane: [[[2, -4, ['..oooo..', '.ohhhho.', '.ohhhho.']], [-1, -1, ['...oooooooo...', '..ohhhhhhhho..', '.ohhHhhhhHhho.', 'ohhhhhhhhhhhho', 'ohhhhhhhhhhhho', 'ohh........hho', '.oh........ho.']]], [[2, -4, ['..oooo..', '.ohhhho.', '.ohhhho.']], [-1, -1, ['...oooooooo...', '..ohhhhhhhho..', '.ohhHhhhhHhho.', 'ohhhhhhhhhhhho', 'ohhhhhhhhhhhho', 'ohhhhhhhhhhhho', '.ohhhhhhhhhho.', '..ohhhhhhhho..']]], [[2, -2, ['..oooo..', '.ohhhho.', '.ohhhho.']], [-1, 1, ['..ohhhhhhhho..', '.ohhHhhhhHhho.', '.ohh......hho.']]]],
}); }
Object.assign(HAT, {
  himiko: [[[0, -4, ['.....oo.....', '....oyyo....', '...oyrryo...', '.o.oyrryo.o.', 'oyo.oyyo.oyo', '.oyyyyyyyyo.', '..oooooooo..']], [3, 10, ['f....f', '.fyyf.']]], [[0, 0, ['............', '.oyyyyyyyyo.', '..oooooooo..']]]],
  kanmuri: [[[0, -4, ['....oooo....', '...oxxxxo...', '...oxxxxo...', '...oxiixo...', '..oxxxxxxo..', '.oxxxxxxxxo.', '.oxxxxxxxxo.']]], [[0, -4, ['....oooo....', '...oxxxxo...', '...oxxxxo...', '...oxxxxo...', '..oxxxxxxo..', '.oxxxxxxxxo.', '.oxxxxxxxxo.', '....oxxo....', '....oxxo....', '....oxxo....']]]],
  zukin2: [[[0, -1, ['...oooooo...', '..occcccco..', '.occcccccco.', '.occcccccco.', '.occcccccco.', '.oooooooooo.']]], [[0, -1, ['...oooooo...', '..occcccco..', '.occcccccco.', '.occcccccco.', '.occcccccco.', '.occcccccco.', '.occcccccco.', '..occcccco..', '..occcccco..']]]],
  jin: [[[-1, -2, ['......oo......', '....ooccoo....', '..ooccccccoo..', '.occccccccaco.', 'occccccccccaco', '.oooooooooooo.']]], 0],
});
Object.assign(ITEM, {
  shaku: [[], [[4, 11, ['oaao', 'oaao', 'oaao', 'saas']]]],
  sokuryo: [[], [[11, -21, ['.ooo.', 'oyryo', 'oyryo', '.ooo.', '..g..', '..g..', '..g..', '..g..', '..g..', '..g..', '..g..', '.sg..', '..g..', '..g..', '..g..', '..g..', '..g..', '..g..', '..g..', '..g..', '..o..']]]],
  neko: [[], [[13, -8, ['.o..o.....', 'oioio..oo.', 'oiiiio..oi', 'oyiyio.oio', 'oiwiiooio.', '.oiiiiiio.', '.oiiiiiio.', '..ow.ow.o.']]]],
});
Object.assign(KAO, { hosohige: [[4, 8, ['h...h']], [6, 10, ['h']]], maro: [[4, 4, ['hh.hh']], [4, 5, ['ss.ss']]], maroshiro: [[4, 5, ['tt.tt']]], mayushiro: [[4, 5, ['hh.hh']]], hige8: [[4, 8, ['hh.hh']], [3, 9, ['h.sms.h']]] });
// しぐさ。2こまずつ
const KAMI = [2, 11, ['oooooooo', 'owwwwwwo', 'owxxwwwo', 'owwwwwwo', 'soooooos']], BAN = [-1, 9, ['oooooooo', 'owwwwwwo', 'owwuwwwo', 'owuuuwwo', 'ouuuuuwo', 'offffffo', 'oooooooo']], ELE = [1, 12, ['oooooooooo', 'owwwrrwwwo', 'owwwrrwwwo', 'oooooooooo']];
Object.assign(ACT, {
  kagami: [[noArm, [9, 1, ['.yyy.', 'yuuwy', 'yuwuy', 'ywuuy', '.yyy.', '.oso.', 'oko..', 'ok...']]], [noArm, [9, 0, ['w.yyy.w', '.yuwuy.', '.ywuwy.', '.yuwuy.', 'w.yyy.w', '..oso..', '.oko...', '.ok....']]]],
  kiku: [[noArm, [9, 5, ['.oo', 'oso', 'sso', 'oko', 'oko', 'ok.']]], [noArm, [1, 11, ['_o', '_o', '_o']], [9, 5, ['.oo', 'oso', 'sso', 'oko', 'oko', 'ok.']], [0, 5, ['oo.', 'oso', 'oss', 'oko', 'oko', '.ko']]]],
  kaku: [[noArm, KAMI, [8, 7, ['..og', '.og.', 'oso.', 'xko.', '.ko.']]], [noArm, KAMI, [6, 8, ['..og.', '.og..', 'oso..', 'xkko.', '..ko.']]]],
  egaku: [[noArm, [1, 11, ['_o', '_o', '_o']], BAN, [7, 9, ['...so', 'xggso', '..oko', '..ko.']]], [noArm, [1, 11, ['_o', '_o', '_o']], BAN, [6, 11, ['...so', 'uggso', '..oko', '..ko.']]]],
  tanzaku: [[noArm, [9, 5, ['.oooo', '.owwo', '.oxwo', '.oxwo', '.owwo', '.owxo', '.owwo', 'sooos', 'kko..']]], 0],
  hakaru: [[noArm, [4, 11, ['owwo', 'owxo', 'ssso']]], 0],
  ereki: [[noArm, ELE, [10, 9, ['...so', '..iio', '.oi..']]], [noArm, ELE, [10, 11, ['oi...', '..iio', '...so']], [-5, 6, ['..y...', '.yy.y.', 'yyyyy.', '..yyy.', '..y..y', '.y....']]]],
  naderu: [[noArm, [9, 11, ['ko..', '.oko', '..so']]], [noArm, [9, 11, ['ko...', '.okko', '...so']]]],
  kenbi: [[noArm, [6, 6, ['.oo...', 'oyyo..', '.oyyo.', '..oyoo', '.oxooo', '.oosso', 'oooooo']], [3, 6, ['sso']]], 0],
});
for (const k of Object.keys(ACT)) if (ACT[k][1] === 0) ACT[k][1] = undefined;
// しるし。5×5 の点の絵。家紋のかわりに、頭の上と、ちょうに出す
Object.assign(MON5, { ijhi: ['t.t.t', '.ttt.', 'ttttt', '.ttt.', 't.t.t'], ijhito: ['.t.t.', '.t.t.', '.....', 't.t.t', 't.t.t'], ijfude: ['...tt', '..tt.', '.tt..', 'tt...', 't....'], ijkaeru: ['t...t', 'ttttt', 't.t.t', 'ttttt', '.ttt.'], ijyama: ['..t..', '.t.t.', '.ttt.', 'ttttt', 'ttttt'], ijashi: ['.t...', '.t.t.', '...t.', '.t...', '.t.t.'], ijden: ['..tt.', '.tt..', 'tttt.', '..t..', '.t...'], ijfune: ['..t..', '..tt.', '..ttt', 'ttttt', '.ttt.'], ijhon: ['tt.tt', 't.t.t', 't.t.t', 't.t.t', '.t.t.'], ijneko: ['t...t', 'tt.tt', 'ttttt', 't.t.t', '.ttt.'], ijken: ['.t...', '..t..', '...t.', 't..t.', 'tttt.'], ijume: ['.t.t.', 't.t.t', '.t.t.', '..t..', '..t..'] });
for (const b of IJIN) MON[b.mon] = (x, y) => MON5[b.mon][Math.floor((y + 10) / 4)]?.[Math.floor((x + 10) / 4)] === 't';
const IJ0 = KINDS.length; KINDS.push(...IJIN.map(b => ({ id: b.id, ij: b, body: b.body, hair: b.hair, hat: b.hat, item: b.item, kao: b.kao, cols: [b.cols], sp: b.item === 'tsue' ? .72 : .9 }))); for (const b of IJIN) WHOSE[b.id] = [b.sei || 1];
const isIj = g => g.kind >= IJ0, isTk = g => g.kind >= BU0, tokOf = g => KINDS[g.kind].bu || KINDS[g.kind].ij;
// ---- 来る、しぐさをする ----
// 武将とは別の時計で、1人ずつ来る。かみなりとふぶきの間と、大宴会の間は、来ない。武将が馬で来ている間は、少し待つ
const newIj = () => ({ t: rnd(70, 130), mae: [], miru: 0, haya: false }); let ij = { t: 90, mae: [], miru: 0 };
const ijNow = () => guests.find(isIj), ijPick = () => { const f = IJIN.filter(b => !ij.mae.slice(-6).includes(b.id)), b = omoPick(f); ij.mae = [...ij.mae, b.id].slice(-12); return b; };
function ijCome(b) {
  const gate = getNav().gate; if (!gate) return false; const e = gateCell(gate.s, gate.a + (gate.b - gate.a >> 1)), o = outside(e, gate.s); meiboKita(b.id);
  const g = { x: o[0][0] + .5, y: o[0][1] + .5, ox: 0, oy: 0, home: e, side: gate.s, dest: -1, kind: IJ0 + IJIN.indexOf(b), v: 0, kid: false, sp: KINDS[IJ0 + IJIN.indexOf(b)].sp, st: 'walk', path: [...o.slice(1), e], wait: .3, step: 0, dir: 1, up: true, look: Math.random() * 97, left: 3, hanasu: 2.4, wz: 0, wzT: 0 }; guests.push(g); bu.kita = clock + 9; bu.dare = g; showKita(b); beep('kita'); return true;
}
function stepIj(dt) {
  const g = ijNow(); if (!g) { if (enkai || enMatsu || storm() || !guests.length) return; if (!(clock < ij.miru)) { ij.miru = clock + 1; ij.haya = IJIN.some(b => !kaisuu(b.id) && joken(b).ok); } if ((ij.t -= ij.haya ? dt * 2 : dt) < 0 && !buNow()?.uma && !bu.kita) { ij.t = rnd(180, 330); ij.miru = 0; ijCome(ijPick()); } return; }
  const b = KINDS[g.kind].ij; if (g.hosu !== undefined && !g.act?.now) { if (g.path.length) { const n = Math.floor(g.step - g.hosu); if (n > 0 && n - (g.hoN || 0) >= 12) { g.hoN = n; buSay(g, `${n}歩、${n + 1}歩……`); } g.hoE = n; } else { buSay(g, `ぴったり、${g.hoE || 1}歩です！`); chikaku(g, 5, q => mood(q, 'shine')); g.hosu = g.hoN = undefined; } return; }
  if (!g.act?.ij && !g.act?.now && !hidden(g) && (g.hanasu -= dt) < 0) { buSay(g, g.hai ? pick(b.say.slice(1).filter(t => t !== g.say)) : b.say[0]); g.hai = true; g.hanasu = rnd(8, 13); }
}
const chikaku = (g, r, f) => { const in0 = !!roomIn(g.x, g.y); for (const q of guests) if (q !== g && !hidden(q) && Math.hypot(q.x - g.x, q.y - g.y) < r && !!roomIn(q.x, q.y) === in0) f(q); };
// 好きな物のそばか、庭のあいた所へ行って、その人だけのしぐさをする。1回来る間に2、3回
function ijWaza(g, f) {
  const b = KINDS[g.kind].ij, N = getNav(); if (g.wz >= 3 || g.wzT > clock || storm() || wetNow(g) && Math.random() < .5) return false; const ok = (x, y) => inside(x, y) && f.cost[y * GW + x] > 0 && !hanaOf(S.floor[y * GW + x]) && !(N.rm[y * GW + x] > 0), l = [];
  if (b.jo.f) for (const o of S.objs) if (+b.jo.f(o)) { const [x0, y0, x1, y1] = rectOf(o); for (let y = y0 - 1; y <= y1; y++) for (let x = x0 - 1; x <= x1; x++) if ((x < x0 || y < y0 || x >= x1 || y >= y1) && ok(x, y)) l.push([x, y], [x, y]); }
  if (b.waza.aruku || !l.length) { l.length = 0; for (let y = 0; y < GD; y++) for (let x = 0; x < GW; x++) if (ok(x, y) && !(N.ins[y * GW + x] > 0)) l.push([x, y]); } if (!l.length) return false;
  const mie = ([x, y]) => [[1, 0], [0, 1], [1, 1], [2, 2]].reduce((n, [a, b]) => n + (inside(x + a, y + b) && N.blk[(y + b) * GW + x + a] ? 1 : 0), 0), m = Math.min(...l.map(mie)); if (!b.waza.aruku) l.splice(0, l.length, ...l.filter(c => mie(c) === m));   // 物のかげにならない所
  const c = b.waza.aruku ? Array.from({ length: 14 }, () => pick(l)).sort((a, c) => f.cost[c[1] * GW + c[0]] - f.cost[a[1] * GW + a[0]])[0] : pick(l), p = f.to([c]); if (!p) return false;
  g.wz++; g.wzT = clock + rnd(22, 38); g.path = p; if (b.waza.aruku) { g.hosu = g.step; g.hoE = 0; g.wait = .4; } else { act(g, b.waza.k, 6.5); g.act.ij = 1; } return true;
}
// しぐさの始まり。手前を向いて話し、まわりの人が、それにこたえる
function ijHajime(g) {
  const w = KINDS[g.kind].ij.waza; g.up = false; buSay(g, w.say); g.sayT = clock + 4.4; g.hanasu = rnd(9, 13);
  chikaku(g, w.fx === 'hanasu' ? 7 : 5, q => { if (w.fx === 'hanasu') { q.say = pick(['あのね', 'きいて、きいて', 'それでね', 'お湯がね', 'きのうね']); q.sayT = clock + .4 + Math.random() * 2; q.moodT = 0; return; } mood(q, w.fx === 'hello' ? 'heart' : w.fx); if (q.at || q.act?.now || q.path.length && Math.random() < .5) return; const u = g.x - q.x, v = g.y - q.y; q.dir = u > v ? 1 : -1; q.up = u + v < -.02; if (w.fx === 'hello') { act(q, 'teofuru', 2.4, true); q.act.mi = true; } else if (w.fx === 'odoroki') { act(q, 'bikkuri', 1.6, true); q.act.mi = true; } });
}
