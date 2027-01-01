// ---- はじめの画面 ----
// 開いた時は、いつもここから始まる。うしろは、今の宿を昼の晴れの庭として、そのまま動かして見せる。題名は、木の板とのれんの絵。名前は namae.json の1か所だけで決める
const DAI = {{NAMAE_JSON}}; let daimei = false, daiK = 1, daiAt = [0, 0];
// 題名の絵。16の点の文字を2倍にして、のれんと、下につるした木の板に書く。yokoP の時は、のれんと板を横にならべる
function daiPic(c, yokoP) {
  const ji = t => { const e = document.createElement('canvas'); e.width = 18; e.height = 18; const g = e.getContext('2d', { willReadFrequently: true }); g.font = '16px "DotGothic16", monospace'; g.textBaseline = 'top'; g.fillText(t, 1, 1); const d = g.getImageData(0, 0, 18, 18).data; let a = 18, b = 0, l = [], top = 18, low = 0; for (let y = 0; y < 18; y++) for (let x = 0; x < 18; x++) if (d[(y * 18 + x) * 4 + 3] > 110) { l.push([x, y]); a = Math.min(a, x); b = Math.max(b, x); top = Math.min(top, y); low = Math.max(low, y); } return (x, y, col, f = 2) => { for (const [i, j] of l) put(Math.round(x - (a + b + 1)) + i * 2, Math.round(y - (top + low + 1)) + j * 2, f, 2, col); }; };   // 字のまん中を x、y に合わせる
  const A = [...DAI.ue], B = [...DAI.shita], w1 = A.length * 38 + 20, w2 = B.length * 33 + 21, w = yokoP ? w1 + w2 + 5 : Math.max(w1, w2) + 2, h = yokoP ? 56 : 94, g = (c.width = w, c.height = h, c.getContext('2d')), K = '#3b2447'; function put(x, y, p, q, col) { g.fillStyle = col; g.fillRect(x, y, p, q); } g.clearRect(0, 0, w, h);
  const p = yokoP ? 1 : (w - w1) >> 1, q = yokoP ? w1 + 4 : (w - w2) >> 1, y = yokoP ? 11 : 52;
  for (const x of yokoP ? [] : [q + 14, q + w2 - 17]) { put(x, 44, 3, 10, K); put(x + 1, 44, 1, 10, '#c98a3a'); }   // 板をつるすひも
  put(p, 3, w1, 7, K); put(p + 1, 4, w1 - 2, 5, '#8a5638'); put(p + 1, 4, w1 - 2, 2, '#b97a45'); for (const x of [p - 1, p + w1 - 3]) { put(x, 1, 4, 11, K); put(x + 1, 2, 2, 9, '#ffd24a'); }   // のれんのぼう
  A.forEach((t, i) => { const x = p + 10 + i * 38, n = i % 2; put(x, 9, 38, 39, K); put(x + 2, 48, 34, 2, K); put(x + 1, 9, 36, 38, n ? '#e8503a' : '#d9402f'); put(x + 1, 9, 36, 3, '#a92c1f'); put(x + 3, 47, 32, 2, n ? '#e8503a' : '#d9402f'); put(x + 33, 12, 4, 35, n ? '#d9402f' : '#c93a2a'); ji(t)(x + 19, 30, '#ffffff'); });
  put(q, y, w2, 39, K); put(q - 1, y + 2, w2 + 2, 35, K); for (let j = 0; j < 37; j++) put(q + 1, y + 1 + j, w2 - 2, 1, j < 2 ? '#ffe9bd' : j > 33 ? '#d99a5c' : j % 9 === 7 ? '#eec283' : '#f5cf92'); for (const x of [q + 4, q + w2 - 6]) put(x, y + 18, 2, 2, '#8a5638'); B.forEach((t, i) => ji(t)(q + 10 + 17 + i * 33, y + 19, K, 3));
}
// 庭と題名を、画面の大きさに合わせる。横の小さい画面では、右にボタン、左に庭
function daiFit() {
  const box = e => $(e).getBoundingClientRect(), c = $('daiLogo'), yokoP = yoko, naga = W > H; daiPic(c, naga); const k = Math.max(1, Math.floor(Math.min((yokoP ? W - 290 : naga ? W * .62 : W * .92) / c.width, (yokoP ? H * .3 : naga ? H * .2 : Math.min(H * .3, 312)) / c.height) * 2) / 2); c.style.width = c.width * k + 'px'; c.style.height = c.height * k + 'px';
  const m = box('daiMenu'), l = box('daiLogo'), x1 = yokoP ? m.left || W : W, t = (l.bottom || 0) - (yokoP ? 26 : 0), b = yokoP ? H : m.top || H, aw = (GW + GD) * Q + 16, ah = (GW + GD) * Q / 2 + 30, z = Math.min(x1 * (yokoP ? 1.06 : 1) / aw, (b - t) * 1.04 / ah);
  view.k = daiK = Math.max(.34, z >= 1 ? Math.floor(z * dpr) / dpr : z); view.x = x1 / 2 - (CX + (GW - GD) * Q / 2) * view.k; view.y = t + (b - t - (ah - 30) * view.k) / 2 - (CY - 8) * view.k; daiAt = [view.x, view.y]; moved = false;
}
const ugoku = () => { if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) view.x = daiAt[0] + Math.sin(clock * .25) * Math.min(16, W * .02); };   // 庭を、ゆっくりゆらす
function daiMark() {                                 // ほぞんした宿がまだない時は、「はじめる」だけを大きく出す
  const ari = Object.keys(store.inns).length > 0; $('tsuzuki').querySelector('span').textContent = ari ? 'つづきから' : 'はじめる'; $('daiNa').textContent = ari ? S.name : ''; $('daiNa').hidden = !ari; $('erabu').hidden = !ari; $('daiMenu').classList.toggle('hajimete', !ari); $('daiBook').querySelector('b').textContent = $('bookN').textContent;
}
function daiSora() { lightN = [...sunNow()]; setWx(true); setSun(); dirty = true; }   // 空を、はじめの画面の晴れの昼と、宿の空とで、入れかえる
function daiOpen() { daimei = true; garden = false; tool = sel = draft = null; pop = ''; document.body.classList.add('daimei'); $('dai').hidden = false; daiSora(); refresh(); daiMark(); daiFit(); }
function hajime() { if (!daimei) return; daimei = false; document.body.classList.remove('daimei'); $('dai').hidden = true; daiSora(); tokiShown = wxShown = ''; refresh(); resize(); fit(); }
function daiInit() {
  $('daiLogo').setAttribute('aria-label', DAI.name); try { document.fonts.load('16px "DotGothic16"', DAI.name).then(() => { if (daimei) daiFit(); }, () => {}); } catch {}
  $('tsuzuki').onclick = () => { beep('pon'); hajime(); }; $('erabu').onclick = () => { beep('tick'); $('house').onclick(); }; $('daiBook').onclick = () => $('bookB').onclick(); $('daiOto').onclick = () => $('bgm').onclick();
  $('atarashi').onclick = () => { beep('tick'); const l = $('ataraL'); l.textContent = ''; for (const [n, d] of [['何もない庭から', { name: '新しい宿', wx: 'auto' }], ['見本から', { ...sample(), name: '見本の宿' }]]) { const b = pickBtn(d, () => { $('atara').close(); go(null, d); }), s = document.createElement('span'); s.textContent = n; b.append(s); b.setAttribute('aria-label', n); l.append(b); } $('atara').showModal(); };
  $('kaeru').onclick = () => { $('menu').close(); watch = false; daiOpen(); }; for (const id of ['inns', 'rename', 'book', 'moveBox']) $(id).addEventListener('close', () => { if (daimei) daiMark(); });
}
