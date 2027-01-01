// ---- はじめの画面 ----
// 開いた時は、いつもここから始まる。うしろは、今の宿を昼の晴れの庭として、そのまま動かして見せる。題名は、木の板とのれんの絵。名前は namae.json の1か所だけで決める
const DAI = {{NAMAE_JSON}}; let daimei = false, daiK = 1, daiAt = [0, 0];
// 題名の絵。16の点の文字を、上の段はそのまま、下の段は2倍にして、のれんにかく
function daiPic(c) {
  const ji = (t, k) => { const n = [...t].length * 16, e = document.createElement('canvas'); e.width = n; e.height = 18; const g = e.getContext('2d', { willReadFrequently: true }); g.font = '16px "DotGothic16", monospace'; g.textBaseline = 'top'; g.fillText(t, 0, 1); const d = g.getImageData(0, 0, n, 18).data; return (put, x, y, col) => { for (let j = 0; j < 18; j++) for (let i = 0; i < n; i++) if (d[(j * n + i) * 4 + 3] > 110) put(x + i * k, y + j * k, k, k, col); }; };
  const a = [...DAI.ue].length, b = [...DAI.shita].length, w1 = a * 16 + 18, w2 = b * 36 + 18, w = Math.max(w1, w2) + 4, h = 78, X = w >> 1, g = (c.width = w, c.height = h, c.getContext('2d')), put = (x, y, p, q, col) => { g.fillStyle = col; g.fillRect(x, y, p, q); }, K = '#3b2447'; g.clearRect(0, 0, w, h);
  const p = X - (w2 >> 1); put(p, 27, w2, 7, K); put(p + 1, 28, w2 - 2, 5, '#8a5638'); put(p + 1, 28, w2 - 2, 2, '#b97a45'); for (const x of [p - 2, p + w2 - 2]) { put(x, 25, 4, 11, K); put(x + 1, 26, 2, 9, '#ffd24a'); }   // のれんのぼう
  [...DAI.shita].forEach((t, i) => { const x = p + 9 + i * 36, n = i % 2; put(x, 33, 36, 42, K); put(x + 2, 77 - 3, 32, 3, K); put(x + 1, 33, 34, 41, n ? '#e8503a' : '#d9402f'); put(x + 1, 33, 34, 3, '#a92c1f'); put(x + 3, 74, 30, 2, n ? '#e8503a' : '#d9402f'); put(x + 31, 36, 4, 38, n ? '#d9402f' : '#c93a2a'); ji(t, 2)(put, x + 2, 38, '#ffffff'); });
  const q = X - (w1 >> 1); put(q, 1, w1, 25, K); put(q - 1, 3, w1 + 2, 21, K); for (let j = 0; j < 23; j++) put(q + 1, 2 + j, w1 - 2, 1, j < 2 ? '#ffe9bd' : j > 20 ? '#d99a5c' : j % 7 === 5 ? '#eec283' : '#f5cf92'); for (const x of [q + 3, q + w1 - 5]) put(x, 12, 2, 2, '#8a5638'); ji(DAI.ue, 1)(put, q + 9, 5, K);
}
// 庭と題名を、画面の大きさに合わせる。横の小さい画面では、右にボタン、左に庭
function daiFit() {
  const box = e => $(e).getBoundingClientRect(), c = $('daiLogo'), yokoP = yoko; if (!c.width) return; const k = Math.max(1, Math.floor(Math.min((yokoP ? W * .46 : W * .92) / c.width, (yokoP ? H * .42 : Math.min(H * .27, 312)) / c.height) * 2) / 2); c.style.width = c.width * k + 'px'; c.style.height = c.height * k + 'px';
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
  daiPic($('daiLogo')); $('daiLogo').setAttribute('aria-label', DAI.name); try { document.fonts.load('16px "DotGothic16"', DAI.name).then(() => { daiPic($('daiLogo')); if (daimei) daiFit(); }, () => {}); } catch {}
  $('tsuzuki').onclick = () => { beep('pon'); hajime(); }; $('erabu').onclick = () => { beep('tick'); $('house').onclick(); }; $('daiBook').onclick = () => $('bookB').onclick(); $('daiOto').onclick = () => $('bgm').onclick();
  $('atarashi').onclick = () => { beep('tick'); const l = $('ataraL'); l.textContent = ''; for (const [n, d] of [['何もない庭から', { name: '新しい宿', wx: 'auto' }], ['見本から', { ...sample(), name: '見本の宿' }]]) { const b = pickBtn(d, () => { $('atara').close(); go(null, d); }), s = document.createElement('span'); s.textContent = n; b.append(s); b.setAttribute('aria-label', n); l.append(b); } $('atara').showModal(); };
  $('kaeru').onclick = () => { $('menu').close(); watch = false; daiOpen(); }; for (const id of ['inns', 'rename', 'book', 'moveBox']) $(id).addEventListener('close', () => { if (daimei) daiMark(); });
}
