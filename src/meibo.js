// ---- 来た人ちょう ----
// だれが何回来たかと、来やすくなる条件。来た回数は、宿とは別の名前(LS + '.kita')で、この機械に1つだけ書く。だから、新しい宿を作っても、もどすをおしても消えない。「宿のひかえ」にも入る
// 本の組(HON)をふやすと、上にタブがならぶ。list の1人は { id, na, yomi, jo, mon, yu } を持つ
let kita = {}; const kaisuu = id => kita[id] || 0;
const kitaOk = o => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, v]) => /^[a-z]{2,20}$/.test(k) && Number.isInteger(v) && v > 0 && v < 1e5));
const loadKita = () => { try { kita = kitaOk(JSON.parse(localStorage.getItem(LS + '.kita'))); } catch { kita = {}; } }, saveKita = () => { try { localStorage.setItem(LS + '.kita', JSON.stringify(kita)); } catch {} };
const addKita = o => { for (const [k, v] of Object.entries(kitaOk(o))) kita[k] = Math.max(kaisuu(k), v); saveKita(); bookBtn(); };   // うつす時は、多い方をのこす
function meiboKita(id) { kita[id] = kaisuu(id) + 1; saveKita(); bookBtn(); if ($('book').open) bookShow(); }
// 天気と時間は、2分前までにあれば、合ったことにする
const atta = {}; function stepAtta() { atta[wxNow] = clock; atta[tokiNow()] = clock; }
function joken(b) { const j = b.jo, k = j.wx || j.toki; if (k) { const ok = clock - (atta[k] ?? -1e9) < 120; return { ok, have: ok ? 1 : 0, n: 1 }; } if (j.g) { const have = j.g(); return { ok: have >= j.n, have, n: j.n }; } let have = 0; for (const o of S.objs) { const v = +j.f(o) || 0; have = j.most ? Math.max(have, v) : have + v; } return { ok: have >= j.n, have, n: j.n }; }
const HON = [{ id: 'busho', name: '武将', yomi: 'ぶしょう', list: [...BUSHO].sort((a, b) => a.star - b.star), need: b => BNEED[b.star - 1], now: () => { const g = buNow(); return g && KINDS[g.kind].bu; } }, { id: 'ijin', name: '偉人', yomi: 'いじん', list: IJIN, now: () => { const g = ijNow(); return g && KINDS[g.kind].ij; } }];
let book = 0, page = '';
const hitoN = () => guests.filter(g => !isTk(g)).length, atta1 = (B, b) => { const j = joken(b), n = B.need?.(b) || 0; return { ...j, need: n, hito: hitoN() >= n, all: j.ok && hitoN() >= n }; };
const atsume = B => B.list.filter(b => kaisuu(b.id)).length;
function bookBtn() { const n = HON.reduce((a, B) => a + atsume(B), 0), N = HON.reduce((a, B) => a + B.list.length, 0); $('bookN').textContent = `${n}/${N}`; $('bookB').setAttribute('aria-label', `来た人を見る。${N}人のうち${n}人`); }
// 人の絵。kage は、かげだけ
function hitoPic(c, kind, mode, kage) {
  const g = { kind, v: 0, uma: 0 }, s = person(g, mode, 'walk'), p = palOf(g, mode, -1), x = c.getContext('2d'), a = s.dx, b = s.dy; let x0 = 99, x1 = -99, y0 = 99, y1 = -99; for (let n = 0; n < s.n; n++) { x0 = Math.min(x0, a[n]); x1 = Math.max(x1, a[n]); y0 = Math.min(y0, b[n]); y1 = Math.max(y1, b[n]); }
  const k = Math.max(1, Math.min(c.width / (x1 - x0 + 1), c.height / (y1 - y0 + 1)) | 0), X = (c.width - (x1 - x0 + 1) * k) >> 1, Y = c.height - (y1 - y0 + 1) * k; x.clearRect(0, 0, c.width, c.height); for (let n = 0; n < s.n; n++) { const q = p[s.c[n]]; x.fillStyle = kage ? '#6d6580' : `rgb(${q & 255},${q >> 8 & 255},${q >> 16 & 255})`; x.fillRect(X + (a[n] - x0) * k, Y + (y1 - b[n]) * k, k, k); }
}
// 色や売り物でえらぶ条件は、それだけの大きな絵(SHIRUSHI)を横にならべる。小さくても見分けられるように
const SHIRUSHI = {
  yu: { c: v => ({ '.': 0, k: '#33263f', a: v, b: '#ffffff' }), g: ['.....kk.....', '....kaak....', '....kaak....', '...kaaaak...', '...kaaaak...', '..kaaaaaak..', '..kaaaaaak..', '.kaaaaaaaak.', '.kabaaaaaak.', '.kabaaaaaak.', '.kabbaaaaak.', '..kabbaaak..', '...kaaaak...', '....kkkk....'] },
  manju: { c: () => ({ '.': 0, k: '#33263f', a: '#a8683c', b: '#d29a64', w: '#fff6e4' }), g: ['...kkkkkk...', '..kaaaaaak..', '.kabbaaaaak.', 'kabbaaaaaaak', 'kabaaaaaaaak', 'kaaaaaaaaaak', 'kwwaaaaaawwk', 'kwwwwwwwwwwk', '.kkkkkkkkkk.'] },
}, IROYU = { 2: '#46b860', 3: '#f26a42' };
const shiru = b => { const p = b.jo.pic; return !p ? null : p.t === 'bath' && IROYU[p.c] ? ['yu', IROYU[p.c]] : p.t === 'mochi' && p.c === 1 ? ['manju'] : null; };
const joMei = b => { const j = b.jo, p = j.pic; return j.wx ? WXS.find(q => q[0] === j.wx)[1] : j.toki ? TOKI.find(q => q[0] === j.toki)[1] : j.mei || (p.yuka ? FLOORS[p.yuka].name : p.t === 'kabe' ? KABE[p.c].name : p.k ? SHI[p.k].name : p.t === 'bath' ? WNAME[p.c] : p.t === 'house' ? HOUSES[p.st].name : p.t === 'mochi' ? COLS.mochi[1][p.c] : ITEMS[p.t].name); };
const joPic = b => b.jo.wx ? ic(WXS.find(q => q[0] === b.jo.wx)[2]) : b.jo.toki ? ic(TOKI.find(q => q[0] === b.jo.toki)[2]) : `<canvas width="${shiru(b) ? 164 : 104}" height="72" class="jo${shiru(b) ? ' haba' : ''}"></canvas>`;
const joRow = (b, j, mei) => `<span class="te${j.ok ? ' ok' : ''}">${joPic(b)}${mei ? `<b>${joMei(b)}</b>` : ''}${j.n > 1 ? `<em>${Math.min(j.have, j.n)}/${j.n}</em>` : ''}${j.ok ? ic('check') : ''}</span>${j.need ? `<span class="te${j.hito ? ' ok' : ''}">${ic('hito')}<em>${j.need}</em>${j.hito ? ic('check') : ''}</span>` : ''}`;
const naR = b => `<ruby>${b.na}<rt>${b.yomi}</rt></ruby>`, starR = b => b.star ? `<i class="ho">${'★'.repeat(b.star)}</i>` : '';
const kindOf = b => KINDS.findIndex(k => k.id === b.id), joDraw = (e, b) => { const c = e.querySelector('.jo'); if (!c) return; if (b.jo.pic.yuka) tex(c, FLOORS[b.jo.pic.yuka].f); else {
  const m = shiru(b); thumb(c, b.jo.pic, null, m ? -30 : 0, m ? 2.5 : 3); if (!m) return;
  const x = c.getContext('2d'), S = SHIRUSHI[m[0]], q = S.c(m[1]), X = 134 - S.g[0].length * 2.5 | 0, Y = 36 - S.g.length * 2.5 | 0; S.g.forEach((l, j) => [...l].forEach((k, i) => { if (q[k]) { x.fillStyle = q[k]; x.fillRect(X + i * 5, Y + j * 5, 5, 5); } }));
} };
function bookShow() {
  const B = HON[book], now = B.now(), one = page && B.list.find(b => b.id === page), ruby = B => `<ruby>${B.name}<rt>${B.yomi}</rt></ruby>`; $('bkHead').innerHTML = one ? `<b>${ruby(B)}ちょう</b><em>${atsume(B)}/${B.list.length}</em>` : HON.map((B, i) => `<button class="tab" data-hon="${i}" aria-pressed="${i === book}">${ruby(B)}<em>${atsume(B)}/${B.list.length}</em></button>`).join(''); $('bkBack').hidden = !one; $('bkList').hidden = !!one; $('bkOne').hidden = !one;
  if (one) return bookOne(B, one, now);
  const l = now ? [now, ...B.list.filter(b => b !== now)] : B.list;
  $('bkList').innerHTML = l.map(b => { const met = kaisuu(b.id), j = atta1(B, b); return `<button class="hc${j.all && !met ? ' go' : ''}${b === now ? ' ima' : ''}" data-id="${b.id}" aria-label="${met ? b.yomi : 'まだ会っていない人'}${b === now ? '。今、来ている' : ''}">${starR(b)}<canvas width="96" height="116"></canvas>${met ? `<span class="na">${naR(b)}</span>` : '<span class="na">？</span>'}<span class="tes">${joRow(b, j)}</span>${b === now ? '<u>来ているよ</u>' : ''}</button>`; }).join('');
  if (B.id === 'busho') enRow($('bkList')); icons($('bkList')); [...$('bkList').querySelectorAll('.hc')].forEach((e, i) => { hitoPic(e.querySelector('canvas'), kindOf(l[i]), 'own', !kaisuu(l[i].id)); joDraw(e, l[i]); });
}
function bookOne(B, b, now) {
  const met = kaisuu(b.id), j = atta1(B, b), e = $('bkOne'); e.innerHTML = `<div class="pics"><canvas width="144" height="174"></canvas>${met ? '<canvas width="144" height="174"></canvas>' : ''}</div><div class="fu">${starR(b)}<h2>${met ? naR(b) : '？？？'}</h2>${met ? `<p class="mo"><canvas width="48" height="48" class="mon"></canvas>${b.kome ? `<span>${b.zen ? '日本ぜんぶで、' : ''}およそ<b>${b.kome}万石</b>といわれている</span>` : ''}</p>${(b.nani || []).map(t => `<p class="nani">${t}</p>`).join('')}<p><b>${met}回</b> 来てくれた</p>` : ''}<p class="tes big">${joRow(b, j, 1)}</p>${b === now ? '<button class="main" id="bkGo">見に行く</button>' : ''}</div>`;
  icons(e); const c = e.querySelectorAll('.pics canvas'); hitoPic(c[0], kindOf(b), 'own', !met); if (met) { hitoPic(c[1], kindOf(b), 'yu'); monPic(e.querySelector('.mon'), b.mon, '#fff', b.yu[0]); } joDraw(e, b); if (b === now) $('bkGo').onclick = () => { $('book').close(); $('kita').onclick(); };
}
function bookInit() {
  loadKita(); bookBtn();
  $('bookB').onclick = () => { page = ''; bookShow(); $('book').showModal(); $('book').scrollTop = 0; beep('tick'); };
  $('bkList').onclick = e => { const c = e.target.closest('[data-id]'); if (c) { page = c.dataset.id; bookShow(); $('book').scrollTop = 0; beep('tick'); } }; $('bkHead').onclick = e => { const c = e.target.closest('[data-hon]'); if (c) { book = +c.dataset.hon; bookShow(); $('book').scrollTop = 0; beep('tick'); } }; $('bkBack').onclick = () => { page = ''; bookShow(); };
}
