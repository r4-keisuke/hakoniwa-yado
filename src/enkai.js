// ---- 武将の大宴会 ----
// 16人みんなに会うと、1回だけ自分から始まる。そのあとは、ちょうのボタンで何回でも見られる。
// 場所(ba)は、① 16人分の席がある大広間(hiroma) ② 庭のあいている所(niwa) ③ 入口の外の、道の横(soto)。上から順に、使える所で開く。だから、かならず始まる
// 出る人(enkai.l)は guests とは別。だから、お客さんの道や数、来た回数、セーブには、かかわらない。画面全体は光らせない
// t 始まってからの秒、l 出る人、owari 帰り始めた時こく。matsu は、始めるのを待っているしるし
let enkai = null, enMatsu = 0; const ENKAI = 'enkai', EN = { ma: 1.15, utage: 30, soto: 5 };
const enNow = b => HON[0].list.every(b => kaisuu(b.id)), ENSAY = ['かんぱい！', 'みんな、来たな！', 'うまい！', 'いい湯だったなあ', 'また会おう！', 'おかわり！', 'たのしいのう！', 'この宿は、日本一だ！'];
// すわる所。席は { c マス, p 体の所, z 高さ, vis 見る所 か f 向き }
const enMon = () => getNav().gate || { s: 0, a: (GW >> 1) - 1, b: (GW >> 1) + 1 };
function enHiroma(f) {                              // 入口から行ける席が、いちばん多い大広間。とこの間に近い、向かい合わせの2列からすわる
  let best = null; for (const o of S.objs) if (isShi(o) && o.k === 'hiroma') { const W = dim0(o)[0] * 2, s = shiSeats(o).map((q, i) => ({ ...q, ura: i < W ? 0 : 99 })).filter(q => f.to([q.cell])).map(q => ({ ura: q.ura, c: q.cell, p: [o.x + q.i / Q, o.y + q.j / Q], z: q.z, f: q.f })); if (!best || s.length > best.s.length) best = { o, s }; }
  if (best) { const { o } = best, m = [o.x + o.w / 2, o.y + o.d / 2]; best.mid = m; best.n = best.s.length; const a = shiAt(o, dim0(o)[0] * Q / 2 | 0, (dim0(o)[1] > 3 ? 2.5 : 1.5) * Q | 0, Q), k = [o.x + a[0] / Q, o.y + a[1] / Q]; best.s.sort((a, b) => a.ura - b.ura + Math.hypot(a.p[0] - k[0], a.p[1] - k[1]) - Math.hypot(b.p[0] - k[0], b.p[1] - k[1])); best.s.length = Math.min(16, best.n); } return best;
}
function enNiwa(f) {                                // あいている所が、いちばん多いあたり。1マスおきにすわる
  const N = getNav(), ok = (x, y) => inside(x, y) && f.cost[y * GW + x] >= 0 && !hanaOf(S.floor[y * GW + x]) && !N.blk[y * GW + x] && !N.rm[y * GW + x] && !(N.ins[y * GW + x] > 0), l = [];
  for (let y = 0; y < GD; y++) for (let x = 0; x < GW; x++) if (ok(x, y)) l.push([x, y]); if (l.length < 16) return null;
  let best = null, top = -1e9; for (const c of l) { let n = 0; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) if (ok(c[0] + a, c[1] + b)) n++; n -= f.cost[c[1] * GW + c[0]] * .02; if (n > top) { top = n; best = c; } }
  const D = c => Math.max(Math.abs(c[0] - best[0]), Math.abs(c[1] - best[1])) + Math.hypot(c[0] - best[0], c[1] - best[1]) * .2, near = l.filter(c => D(c) > 1).sort((a, b) => D(a) - D(b)), odd = near.filter(c => (c[0] - best[0] & 1) === 0 && (c[1] - best[1] & 1) === 0), s = [...odd.slice(0, 16)]; for (const c of [...near, ...l]) { if (s.length >= 16) break; if (!s.includes(c)) s.push(c); }
  const mid = [best[0] + .5, best[1] + .5]; return { mid, s: s.map(c => ({ c, p: [c[0] + .5, c[1] + .5], z: 0, vis: mid })) };
}
// 入口の外の所。yoko 道のまん中から横へ、oku 庭のはしから外へ
const enSoto = (e, s, yoko, oku) => { const [dx, dy] = SOTO[s]; return [e[0] + .5 + dx * (oku + .5) + (dx ? 0 : yoko), e[1] + .5 + dy * (oku + .5) + (dy ? 0 : yoko)]; }, enMieru = ([x, y]) => { const X = (x - y) * Q + CX, Y = (x + y) * Q / 2 + CY + 16; return X > 14 && X < BW - 14 && Y > 40 && Y < BH - 2; };
function enMichi(gate, e) {                         // 道をはさんで、両がわに3列ずつ。絵からはみ出す時は、反対がわへ
  const h = (gate.b - gate.a) / 2, c0 = (gate.s % 2 ? e[1] : e[0]) + .5 - (gate.a + gate.b) / 2, L = [1.6, 2.65, 3.7], k = m => [0, 1, 2, 3, 4, 5].map(i => m * (h + (m > 0 === gate.s % 2 < 1 ? 2.1 : .9) + i * 1.15) - c0), s = []; for (const [i, y] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1], [3, 1], [3, -1], [4, 1], [4, -1], [5, 1], [5, -1]].map(([i, m]) => [i, k(m)[i]])) for (const q of L) { const p = enSoto(e, gate.s, y, q); if (s.length < 16 && enMieru(p)) s.push({ c: [p[0] - .5, p[1] - .5], p, z: 0, vis: enSoto(e, gate.s, 0, q), mae: enSoto(e, gate.s, 0, q) }); }
  while (s.length < 16) s.push({ ...s[s.length % Math.max(1, s.length)] || { c: e, p: enSoto(e, gate.s, 0, 2), z: 0, vis: e, mae: e } }); return { mid: enSoto(e, gate.s, 0, 2.6), s };
}
function enBasho() { const gate = enMon(), e = gateCell(gate.s, gate.a + (gate.b - gate.a >> 1)), f = flood(e[0], e[1]), h = enHiroma(f), n = h?.n || 0, w = n < 16 && enNiwa(f), q = n >= 16 ? { ba: 'hiroma', ...h } : w ? { ba: 'niwa', ...w } : { ba: 'soto', ...enMichi(gate, e) }; return { ...q, n, gate, e, f }; }
// 入口のマスから席まで。大広間は、さいごにざぶとんの上へ
const enIku = (q, t) => q.ba === 'soto' ? [[t.mae[0] - .5, t.mae[1] - .5], t.c] : [...q.f.to([t.c]) || [t.c], ...(q.ba === 'hiroma' ? [[t.p[0] - .5, t.p[1] - .5]] : [])];
const enKey = () => { const o = S.objs.find(o => o.id === enkai.oid); return o ? [o.x, o.y, o.w, o.d, o.r].join() : ''; };
const enSuwaru = (g, t) => { g.c = t.c; g.p = t.p; g.taka = t.z; g.vis = t.vis; g.f = t.f; };
const enTo = (E, q) => Object.assign(E, { ba: q.ba, mid: q.mid, oid: q.o?.id || 0, n: q.n }) && (E.hk = E.oid ? enKey() : '');
function enStart() {
  const q = enBasho(), s = q.gate.s, [dx, dy] = SOTO[s], L = HON[0].list, far = t => q.ba === 'soto' ? Math.hypot(t.p[0] - q.e[0], t.p[1] - q.e[1]) : q.f.cost[t.c[1] * GW + t.c[0]], seat = q.s.sort((a, b) => far(b) - far(a));   // 遠い席から、先に来る
  enkai = { t: 0, side: s, e: q.e, owari: 0, l: L.map((b, i) => { const g = { kind: kindOf(b), v: 0, kid: false, sp: 1, yu: false, i, i0: L.length - 1 - i, st: 'walk', ox: 0, oy: 0, look: i * 7.3, wait: 0, step: 0, dir: 1, up: true, x: q.e[0] + .5 + dx * EN.soto, y: q.e[1] + .5 + dy * EN.soto, uma: 1, path: [], iku: [[q.e[0] + dx, q.e[1] + dy], ...(q.ba === 'soto' ? [] : [q.e]), ...enIku(q, seat[i])], fase: 0, hp: 0 }; enSuwaru(g, seat[i]); return g; }) }; enTo(enkai, q);
  sel = tool = draft = null; bu.kita = clock + 9; const e = $('kita'); monPic(e.querySelector('canvas'), 'kiri', '#fff', '#c23a34'); e.querySelector('ruby').innerHTML = '武将大宴会<rt>ぶしょう だいえんかい</rt>'; e.querySelector('i').textContent = ''; e.querySelector('s').textContent = 'だ！'; e.setAttribute('aria-label', 'ぶしょう だいえんかい。見に行く'); e.hidden = garden; beep('kita'); enMiru(); refresh(); return true;
}
// 大広間を動かした、しまった、庭の席がうまった時は、場所を決め直して、みんなで歩いてうつる
function enIdou() {
  const E = enkai, q = enBasho(), M = { ...E, ...q }; enTo(E, q); E.l.forEach((g, i) => {
    const t = q.s[i]; if (g.fase > 3) return; enSuwaru(g, t); if (g.fase < 2) { g.iku = [g.iku[0], ...(q.ba === 'soto' ? [] : [q.e]), ...enIku(M, t)]; return; }
    const x = Math.floor(g.x), y = Math.floor(g.y), n = inside(x, y), f = n && flood(x, y); g.act = null; g.fase = 2; g.path = q.ba === 'soto' ? [...(n ? [...f.to([q.e]) || [], q.e] : []), ...enIku(q, t)] : n ? [...f.to([t.c]) || [t.c], ...enIku(q, t).slice(-1)] : [q.e, ...enIku(q, t)];
  });
}
// 帰り道。始まったあとにかべや物がふえていても通れるように、その時に調べ直す
function enKaeri(g) { const E = enkai, q = { ba: E.ba, f: E.ba === 'soto' ? null : flood(E.e[0], E.e[1]) }, [dx, dy] = SOTO[E.side], t = { c: g.c, p: g.p, mae: g.vis }; return [...enIku(q, t).reverse().slice(1), ...(E.ba === 'soto' ? [] : [E.e]), [E.e[0] + dx, E.e[1] + dy]]; }
// 画面を、来る人の方へ動かす。みんながすわったら、席の方へ
function enMiru() { const E = enkai; if (view.k > 2) zoom(2); const p = E.kan || E.ba === 'soto' ? E.mid : [(E.e[0] + .5 + E.mid[0]) / 2, (E.e[1] + .5 + E.mid[1]) / 2]; pan = { g: { x: p[0], y: p[1] }, t: 0, ima: 1 }; }
// 馬の待つ所。入口の左右に、4頭ずつ2れつ。外で宴会をする時は、席のもっと外がわ。画面の絵からはみ出す所は、とばす
function enUma(g) { const E = enkai, k = E.ba + E.e + E.side; if (E.umaK !== k) { E.umaK = k; const l = [], x0 = E.ba === 'soto' ? Math.max(...E.l.map(g => Math.abs(E.side % 2 ? g.p[1] - E.e[1] - .5 : g.p[0] - E.e[0] - .5))) + 1.8 : 2.2; for (const m of [.9, 2.8, 4.6]) for (let i = 0; i < 6; i++) for (const q of [1, -1]) { const y = q * (x0 + i * 2), p = enSoto(E.e, E.side, y, m); if (enMieru(p)) l.push({ p, y, m, n: (m > 4) * 9 + (i > 3) * 5 + i + m }); } l.sort((a, b) => a.n - b.n); E.umaL = l; } return E.umaL[g.i] || { p: enSoto(E.e, E.side, 0, 6), y: 0, m: 6 }; }
function enWalk(g, dt, sp) { const [tx, ty] = g.path[0], dx = tx + .5 - g.x, dy = ty + .5 - g.y, l = Math.hypot(dx, dy), v = dt * sp; if (l <= v) { g.x = tx + .5; g.y = ty + .5; g.path.shift(); } else { g.x += dx / l * v; g.y += dy / l * v; } g.step += dt * 5; if (Math.abs(dx - dy) > .02) g.dir = dx > dy ? 1 : -1; g.up = dx + dy < -.02; }
function stepEnkai(dt) {
  if (!enkai) { if (!enNow()) return; if (!kaisuu(ENKAI) && !enMatsu && !buNow()) enMatsu = clock + 6; if (enMatsu && enMatsu < clock && !buNow() && !storm() && !garden && !sel && !tool && !document.querySelector('dialog[open]')) { enMatsu = 0; enStart(); } return; }
  const E = enkai, N = getNav(); E.t += dt; const [dx, dy] = SOTO[E.side], hatu = g => (E.owari ? E.owari + (15 - g.i) * .5 : g.i * EN.ma);
  if (E.ba === 'hiroma' && !E.owari) { if (E.hk === null) E.hk = enKey(); else if (enKey() !== E.hk) enIdou(); }
  if (E.ba === 'hiroma') for (const g of guests) { if (g.at?.id === E.oid) { if (g.st === 'stay') g.wait = 0; } else if (g.goal?.id === E.oid) { g.goal = null; g.path = []; g.wait = .3; } }   // 先にいたお客さんは、席をあける
  for (const g of E.l) {
    if (g.fase === 0 && E.t > hatu(g)) { g.fase = 1; g.path = [g.iku[0]]; }
    else if (g.fase === 1) { if (g.path.length) enWalk(g, dt, 2.1); else { g.uma = 0; g.fase = 2; g.path = g.iku.slice(1); } }
    else if (g.fase === 2) { g.hp = Math.min(1, g.hp + dt * .5); if (g.path.length) enWalk(g, dt, 2.2); else { g.fase = 3; if (g.vis) { const u = g.vis[0] - g.x, v = g.vis[1] - g.y; g.dir = u > v ? 1 : -1; g.up = u + v < -.3; } else Object.assign(g, faceOf(g.f)); g.act = { k: 'tabe', t: g.i, d: 1e9, now: true, mi: true }; } }
    else if (g.fase === 3) {
      if (E.ba === 'niwa' && !E.owari && N.blk[g.c[1] * GW + g.c[0]]) { if (enUtsuru(g, N)) continue; enIdou(); break; }
      g.act.t += dt; if (!E.owari && Math.floor(g.act.t / 5) !== g.ban) { g.ban = Math.floor(g.act.t / 5); const k = ['tabe', 'macha', E.ba === 'hiroma' ? 'macha' : 'teofuru', 'tabe', E.ba === 'hiroma' ? 'tabe' : 'uchiwa'][(g.ban + g.i) % 5]; g.act.k = k; if (g.ban % 3 === g.i % 3) { if (E.l.filter(q => q.sayT > clock).length < 2) { g.say = ENSAY[(g.i * 3 + g.ban) % ENSAY.length]; g.sayT = clock + 2.6; } else mood(g, ['food', 'heart', 'note'][g.i % 3]); } }
      if (E.owari && E.t > hatu(g)) { g.act = null; g.fase = 4; g.path = enKaeri(g); }
    }
    else if (g.fase === 4) { if (g.path.length <= 4) g.hp = Math.max(0, g.hp - dt * .6); if (g.path.length) enWalk(g, dt, 2.4); else { g.uma = 1; g.hp = 0; g.fase = 5; g.path = [[E.e[0] + dx * EN.soto, E.e[1] + dy * EN.soto]]; } }
    else if (g.fase === 5) { if (g.path.length) enWalk(g, dt, 2.6); else g.fase = 6; }
  }
  if (E.kan && !E.owari && (E.bi = (E.bi || 0) - dt) < 0) { E.bi = 1.4; const q = guests.filter(q => !q.at && !q.act && Math.hypot(q.x - E.mid[0], q.y - E.mid[1]) < 7); if (q.length) mood(pick(q), pick(['shine', 'heart', 'note'])); }   // 近くのお客さんも、よろこぶ
  if (!E.owari && E.l.every(g => g.fase === 3)) { if (!E.kan) { E.kan = E.t; if (!ptr.size && !busyHands()) enMiru(); beep('pon'); } if (E.t > E.kan + EN.utage) E.owari = E.t; } if (storm() && E.ba !== 'hiroma' && !E.owari && E.l.every(g => g.fase === 3)) E.owari = E.t;
  if (E.l.every(g => g.fase === 6)) enEnd();
}
// 庭の席に物が置かれたら、近くのあいている所へうつる
function enUtsuru(g, N) { let b = null, m = 1e9; for (let y = 0; y < GD; y++) for (let x = 0; x < GW; x++) { const d = Math.hypot(x - g.c[0], y - g.c[1]); if (d < m && !N.blk[y * GW + x] && !N.rm[y * GW + x] && !(N.ins[y * GW + x] > 0) && !enkai.l.some(q => q !== g && q.c[0] === x && q.c[1] === y)) { m = d; b = [x, y]; } } if (!b) return false; g.c = b; g.p = [b[0] + .5, b[1] + .5]; g.act = null; g.fase = 2; g.path = [b]; return true; }
function enEnd() { enkai = null; const first = !kaisuu(ENKAI); meiboKita(ENKAI); if (first) { toast('金びょうぶが、「かざり」にふえたよ！'); hint1('kaza'); beep('kita'); openCat(cat); } }
const hint1 = k => { const b = $('tabs').querySelector(`[data-cat="${k}"]`); if (b) { b.classList.remove('hint'); void b.offsetWidth; b.classList.add('hint'); } };
// 今かく人と馬。馬は、おりた所から庭のはしにそって横へ、それから外へ歩く
const enL = () => enkai ? enkai.l.filter(g => g.fase && g.fase < 6) : [], enU = () => enkai ? enkai.l.filter(g => !g.uma && g.fase).map(g => { const E = enkai, { y, m } = enUma(g), p = g.hp, l = Math.abs(y) + Math.abs(m - .5), q = p * l, a = Math.min(q, Math.abs(y)) * Math.sign(y), b = .5 + Math.max(0, q - Math.abs(y)) * Math.sign(m - .5), [u, v] = enSoto(E.e, E.side, a, b); return { uma: true, kind: g.kind, x: u, y: v, go: p > 0 && p < 1, dir: g.i % 2 ? 1 : -1 }; }) : [];
function enMawasu(at, cel) { if (!enkai) return; const E = enkai; E.e = cel(E.e); E.side = (E.side + 1) % 4; E.mid = at(E.mid); E.hk = E.oid ? null : ''; E.umaK = ''; for (const g of E.l) { g.p = at(g.p); if (g.vis) g.vis = at(g.vis); else g.f = (g.f + 1) % 4; [g.x, g.y] = at([g.x, g.y]); g.path = g.path.map(cel); g.iku = g.iku.map(cel); g.c = cel(g.c); Object.assign(g, faceOf(((g.up ? g.dir > 0 ? 2 : 3 : g.dir > 0 ? 1 : 0) + 1) % 4)); } }
// 赤いしき物と、ひらひら落ちる花びら
function enShiki() { if (enkai && enkai.ba !== 'hiroma') for (const g of enkai.l) if (g.fase === 3) { const [x, y] = g.c, h = enkai.ba === 'soto' ? 16 : 0; for (let j = 1; j < 15; j++) for (let i = 1; i < 15; i++) { const u = Math.round(x * Q) + i, v = Math.round(y * Q) + j, n = (((u + v) >> 1) + CY + h) * BW + u - v + CX, c = C32(i < 3 || j < 3 || i > 12 || j > 12 ? '#ffd9a0' : '#d8412f'); for (const m of [n - 1, n]) if (m >= 0 && m < out.length && dep[m] <= u + v + 2) out[m] = nowC(c, shade(c, Math.max(3, lvl[m])), false); } } }
function enHana() { if (!enkai || !enkai.kan) return; const [a, b] = enkai.mid, h = enkai.ba === 'soto' ? 16 : 0, k = Math.min(1, enkai.t - enkai.kan) * (enkai.owari ? Math.max(0, 1 - (enkai.t - enkai.owari) / 4) : 1), N = Math.round(46 * k); for (let q = 0; q < N; q++) { const p = (clock * (.09 + hash(q, 3) * .05) + hash(q, 1)) % 1, u = (a - 6 + hash(q, 5) * 12) * Q, v = (b - 6 + hash(q, 6) * 12) * Q, X = u - v + CX + Math.sin(p * 9 + q) * 7, Y = (u + v) / 2 + CY + h - 92 * (1 - p), c = C32(['#ffb8d0', '#ffd23f', '#ffffff'][q % 3]), w = n => nowC(c, shade(c, 4), false); dot(X, Y, w, 1); dot(X + 1, Y, w, 1); } }
// ちょうの中の、大宴会のらん。16人に会うまでは、びょうぶのかげだけ
function enRow(l) {
  const ok = enNow(), e = document.createElement('div'); e.className = 'enr'; const n = '<ruby>大宴会<rt>だいえんかい</rt></ruby>';
  e.innerHTML = `<canvas width="184" height="92"${ok ? '' : ' class="kg"'}></canvas>${ok ? `<button class="main" id="bkEn">${n}を見る</button>` : '<span>16人みんなに会うと……？</span>'}`; l[ok ? 'prepend' : 'append'](e); thumb(e.firstChild, { t: 'byobu', r: 0, c: 0 }, null, 0, 3);
  if (ok) {                                         // 今開く場所。大広間は、席の数も出す
    const q = enBasho(), t = document.createElement('div'); t.className = 'tes'; t.innerHTML = [['hiroma', '大広間', `${Math.min(16, q.n)}/16`], ['niwa', '庭', ''], ['soto', '入口の前', '']].map(([k, n, m]) => `<span class="te${q.ba === k ? ' ok' : ''}" data-ba="${k}"><canvas width="104" height="72" class="jo"></canvas><b>${n}</b>${m ? `<em>${m}</em>` : ''}${q.ba === k ? ic('check') : ''}</span>`).join(''); e.append(t);
    const c = t.querySelectorAll('canvas'); thumb(c[0], { t: 'shi', k: 'hiroma', w: 4, d: 4, r: 0 }, null, 0, 3); thumb(c[1], { t: 'sakura', r: 0, c: 0 }, null, 0, 3); thumb(c[2], { t: 'mon', r: 0, c: 0 }, null, 0, 3);
  }
  if (ok) e.querySelector('button').onclick = () => { $('book').close(); if (!enkai) { enMatsu = 0; enStart(); } else enMiru(); };
}
