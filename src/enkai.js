// ---- 武将の大宴会 ----
// 16人みんなに会うと、1回だけ自分から始まる。そのあとは、ちょうのボタンで何回でも見られる。
// 出る人(enkai.l)は guests とは別。だから、お客さんの道や数、来た回数、セーブには、かかわらない。画面全体は光らせない
// t 始まってからの秒、l 出る人、owari 帰り始めた時こく。matsu は、始めるのを待っているしるし
let enkai = null, enMatsu = 0; const ENKAI = 'enkai', EN = { ma: 1.15, utage: 30, soto: 5 };
const enNow = b => HON[0].list.every(b => kaisuu(b.id)), ENSAY = ['かんぱい！', 'みんな、来たな！', 'うまい！', 'いい湯だったなあ', 'また会おう！', 'おかわり！', 'たのしいのう！', 'この宿は、日本一だ！'];
// すわる所。入口から行けて、あいている所が、いちばん多いあたり。1マスおきにすわる
function enSeki() {
  const N = getNav(), gate = N.gate; if (!gate) return null; const e = gateCell(gate.s, gate.a + (gate.b - gate.a >> 1)), f = flood(e[0], e[1]), ok = (x, y) => inside(x, y) && f.cost[y * GW + x] >= 0 && !hanaOf(S.floor[y * GW + x]) && !N.blk[y * GW + x] && !N.rm[y * GW + x] && !(N.ins[y * GW + x] > 0), l = [];
  for (let y = 0; y < GD; y++) for (let x = 0; x < GW; x++) if (ok(x, y)) l.push([x, y]); if (!l.length) return null;
  let best = null, top = -1; for (const c of l) { let n = 0; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) if (ok(c[0] + a, c[1] + b)) n++; n -= f.cost[c[1] * GW + c[0]] * .02; if (n > top) { top = n; best = c; } }
  const D = c => Math.max(Math.abs(c[0] - best[0]), Math.abs(c[1] - best[1])) + Math.hypot(c[0] - best[0], c[1] - best[1]) * .2, near = l.filter(c => D(c) > 1).sort((a, b) => D(a) - D(b)), odd = near.filter(c => (c[0] - best[0] & 1) === 0 && (c[1] - best[1] & 1) === 0), s = [...odd.slice(0, 16)]; for (const c of [...near, ...l]) { if (s.length >= 16) break; if (!s.includes(c)) s.push(c); } while (s.length < 16) s.push(s[s.length % l.length]);
  return { gate, e, f, mid: [best[0] + .5, best[1] + .5], s };
}
function enStart() {
  const q = enSeki(); if (!q) { toast('庭に、あいた所を作ろう'); return false; } const s = q.gate.s, [dx, dy] = SOTO[s], L = HON[0].list, seat = q.s.sort((a, b) => q.f.cost[b[1] * GW + b[0]] - q.f.cost[a[1] * GW + a[0]]);   // 遠い席から、先に来る
  enkai = { t: 0, side: s, e: q.e, mid: q.mid, owari: 0, l: L.map((b, i) => { const c = seat[i], p = q.f.to([c]) || []; return { kind: kindOf(b), v: 0, kid: false, sp: 1, yu: false, i, i0: L.length - 1 - i, st: 'walk', ox: 0, oy: 0, look: i * 7.3, wait: 0, step: 0, dir: 1, up: true, x: q.e[0] + .5 + dx * EN.soto, y: q.e[1] + .5 + dy * EN.soto, uma: 1, path: [], c, iku: [[q.e[0] + dx, q.e[1] + dy], q.e, ...p], fase: 0, hp: 0 }; }) };
  sel = tool = draft = null; bu.kita = clock + 9; const e = $('kita'); monPic(e.querySelector('canvas'), 'kiri', '#fff', '#c23a34'); e.querySelector('ruby').innerHTML = '武将大宴会<rt>ぶしょう だいえんかい</rt>'; e.querySelector('i').textContent = ''; e.querySelector('s').textContent = 'だ！'; e.setAttribute('aria-label', 'ぶしょう だいえんかい。見に行く'); e.hidden = garden; beep('kita'); enMiru(); refresh(); return true;
}
// 画面を、来る人の方へ動かす。みんながすわったら、席の方へ
function enMiru() { const E = enkai; if (view.k > 2) zoom(2); const p = E.kan ? E.mid : [(E.e[0] + .5 + E.mid[0]) / 2, (E.e[1] + .5 + E.mid[1]) / 2]; pan = { g: { x: p[0], y: p[1] }, t: 0, ima: 1 }; }
// 馬の待つ所。入口の左右に、4頭ずつ2れつ
function enUma(g) { const [dx, dy] = SOTO[enkai.side], i = g.i, m = i % 2 ? 1 : -1, a = m * (2.2 + (i >> 1) % 4 * 2), d = 1.4 + (i >> 3) * 1.9; return [enkai.e[0] + .5 + dx * d + (dx ? 0 : a), enkai.e[1] + .5 + dy * d + (dy ? 0 : a)]; }
function enWalk(g, dt, sp) { const [tx, ty] = g.path[0], dx = tx + .5 - g.x, dy = ty + .5 - g.y, l = Math.hypot(dx, dy), v = dt * sp; if (l <= v) { g.x = tx + .5; g.y = ty + .5; g.path.shift(); } else { g.x += dx / l * v; g.y += dy / l * v; } g.step += dt * 5; if (Math.abs(dx - dy) > .02) g.dir = dx > dy ? 1 : -1; g.up = dx + dy < -.02; }
function stepEnkai(dt) {
  if (!enkai) { if (!enNow()) return; if (!kaisuu(ENKAI) && !enMatsu && !buNow()) enMatsu = clock + 6; if (enMatsu && enMatsu < clock && !buNow() && !storm() && !garden && !sel && !tool && !document.querySelector('dialog[open]')) { enMatsu = 0; if (!enStart()) enMatsu = clock + 60; } return; }
  const E = enkai, N = getNav(); E.t += dt; const [dx, dy] = SOTO[E.side], hatu = g => (E.owari ? E.owari + (15 - g.i) * .5 : g.i * EN.ma);
  for (const g of E.l) {
    if (g.fase === 0 && E.t > hatu(g)) { g.fase = 1; g.path = [g.iku[0]]; }
    else if (g.fase === 1) { if (g.path.length) enWalk(g, dt, 2.1); else { g.uma = 0; g.fase = 2; g.path = g.iku.slice(1); } }
    else if (g.fase === 2) { g.hp = Math.min(1, g.hp + dt * .5); if (g.path.length) enWalk(g, dt, 2.2); else { g.fase = 3; const u = E.mid[0] - g.x, v = E.mid[1] - g.y; g.dir = u > v ? 1 : -1; g.up = u + v < -.3; g.act = { k: 'tabe', t: g.i, d: 1e9, now: true, mi: true }; } }
    else if (g.fase === 3) {
      if (N.blk[g.c[1] * GW + g.c[0]]) { enUtsuru(g, N); continue; }
      g.act.t += dt; if (!E.owari && Math.floor(g.act.t / 5) !== g.ban) { g.ban = Math.floor(g.act.t / 5); const k = ['tabe', 'macha', 'teofuru', 'tabe', 'uchiwa'][(g.ban + g.i) % 5]; g.act.k = k; if (g.ban % 3 === g.i % 3) { if (E.l.filter(q => q.sayT > clock).length < 2) { g.say = ENSAY[(g.i * 3 + g.ban) % ENSAY.length]; g.sayT = clock + 2.6; } else mood(g, ['food', 'heart', 'note'][g.i % 3]); } }
      if (E.owari && E.t > hatu(g)) { g.act = null; g.fase = 4; g.path = [...g.iku].reverse().slice(1); }
    }
    else if (g.fase === 4) { if (g.path.length <= 4) g.hp = Math.max(0, g.hp - dt * .6); if (g.path.length) enWalk(g, dt, 2.4); else { g.uma = 1; g.hp = 0; g.fase = 5; g.path = [[E.e[0] + dx * EN.soto, E.e[1] + dy * EN.soto]]; } }
    else if (g.fase === 5) { if (g.path.length) enWalk(g, dt, 2.6); else g.fase = 6; }
  }
  if (E.kan && !E.owari && (E.bi = (E.bi || 0) - dt) < 0) { E.bi = 1.4; const q = guests.filter(q => !q.at && !q.act && Math.hypot(q.x - E.mid[0], q.y - E.mid[1]) < 7); if (q.length) mood(pick(q), pick(['shine', 'heart', 'note'])); }   // 近くのお客さんも、よろこぶ
  if (!E.owari && E.l.every(g => g.fase === 3)) { if (!E.kan) { E.kan = E.t; if (!ptr.size && !busyHands()) enMiru(); beep('pon'); } if (E.t > E.kan + EN.utage) E.owari = E.t; } if (storm() && !E.owari && E.l.every(g => g.fase === 3)) E.owari = E.t;
  if (E.l.every(g => g.fase === 6)) enEnd();
}
// すわっている所に物が置かれたら、近くのあいている所へうつる
function enUtsuru(g, N) { let b = null, m = 1e9; for (let y = 0; y < GD; y++) for (let x = 0; x < GW; x++) { const d = Math.hypot(x - g.c[0], y - g.c[1]); if (d < m && !N.blk[y * GW + x] && !N.rm[y * GW + x] && !enkai.l.some(q => q !== g && q.c[0] === x && q.c[1] === y)) { m = d; b = [x, y]; } } if (b) { g.c = b; g.act = null; g.fase = 2; g.path = [b]; g.iku = [...g.iku, b]; } else g.fase = 6; }
function enEnd() { enkai = null; const first = !kaisuu(ENKAI); meiboKita(ENKAI); if (first) { toast('金びょうぶが、「かざり」にふえたよ！'); hint1('kaza'); beep('kita'); openCat(cat); } }
const hint1 = k => { const b = $('tabs').querySelector(`[data-cat="${k}"]`); if (b) { b.classList.remove('hint'); void b.offsetWidth; b.classList.add('hint'); } };
// 今かく人と馬
const enL = () => enkai ? enkai.l.filter(g => g.fase && g.fase < 6) : [], enU = () => enkai ? enkai.l.filter(g => !g.uma && g.fase).map(g => { const [a, b] = enUma(g), p = g.hp, [dx, dy] = SOTO[enkai.side], s = [enkai.e[0] + .5 + dx, enkai.e[1] + .5 + dy]; return { uma: true, kind: g.kind, x: s[0] + (a - s[0]) * p, y: s[1] + (b - s[1]) * p, go: p > 0 && p < 1, dir: g.i % 2 ? 1 : -1 }; }) : [];
function enMawasu(at, cel) { if (!enkai) return; const E = enkai; E.e = cel(E.e); E.side = (E.side + 1) % 4; E.mid = at(E.mid); for (const g of E.l) { [g.x, g.y] = at([g.x, g.y]); g.path = g.path.map(cel); g.iku = g.iku.map(cel); g.c = cel(g.c); Object.assign(g, faceOf(((g.up ? g.dir > 0 ? 2 : 3 : g.dir > 0 ? 1 : 0) + 1) % 4)); } }
// 赤いしき物と、ひらひら落ちる花びら
function enShiki() { if (enkai) for (const g of enkai.l) if (g.fase === 3) { const [x, y] = g.c; for (let j = 1; j < 15; j++) for (let i = 1; i < 15; i++) { const u = x * Q + i, v = y * Q + j, n = (((u + v) >> 1) + CY) * BW + u - v + CX, c = C32(i < 3 || j < 3 || i > 12 || j > 12 ? '#ffd9a0' : '#d8412f'); for (const m of [n - 1, n]) if (m >= 0 && m < out.length && dep[m] <= u + v + 2) out[m] = nowC(c, shade(c, Math.max(3, lvl[m])), false); } } }
function enHana() { if (!enkai || !enkai.kan) return; const [a, b] = enkai.mid, k = Math.min(1, enkai.t - enkai.kan) * (enkai.owari ? Math.max(0, 1 - (enkai.t - enkai.owari) / 4) : 1), N = Math.round(46 * k); for (let q = 0; q < N; q++) { const p = (clock * (.09 + hash(q, 3) * .05) + hash(q, 1)) % 1, u = (a - 6 + hash(q, 5) * 12) * Q, v = (b - 6 + hash(q, 6) * 12) * Q, X = u - v + CX + Math.sin(p * 9 + q) * 7, Y = (u + v) / 2 + CY - 92 * (1 - p), c = C32(['#ffb8d0', '#ffd23f', '#ffffff'][q % 3]), w = n => nowC(c, shade(c, 4), false); dot(X, Y, w, 1); dot(X + 1, Y, w, 1); } }
// ちょうの中の、大宴会のらん。16人に会うまでは、びょうぶのかげだけ
function enRow(l) {
  const ok = enNow(), e = document.createElement('div'); e.className = 'enr'; const n = '<ruby>大宴会<rt>だいえんかい</rt></ruby>';
  e.innerHTML = `<canvas width="184" height="92"${ok ? '' : ' class="kg"'}></canvas>${ok ? `<button class="main" id="bkEn">${n}を見る</button>` : '<span>16人みんなに会うと……？</span>'}`; l[ok ? 'prepend' : 'append'](e); thumb(e.firstChild, { t: 'byobu', r: 0, c: 0 }, null, 0, 3);
  if (ok) e.querySelector('button').onclick = () => { $('book').close(); if (!enkai) { enMatsu = 0; enStart(); } else enMiru(); };
}
