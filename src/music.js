// 宿の音楽: 音のファイルは使わず、下の楽ふを、その場で鳴らす。このゲームのために作った曲。
// ゆっくり息をするような低い和音の上に、まるい琴の音が、間をあけて少しずつ落ちる。高い音、かたい音、急に大きくなる音は使わない。
// 音は ファ・ソ・ラ・ド・レ を中心にえらび、となりの音がぶつからないようにしてある
const BEAT = 60 / 62, VOL = .42;
// 和音: [低い音, のばす音が3つ, 琴のかざりに使う音が2つ]
const CHORD = { F: [41, 53, 57, 60, 62, 67], D: [38, 50, 57, 62, 65, 69], B: [46, 53, 58, 62, 65, 67], C: [48, 55, 60, 67, 62, 60], G: [43, 55, 58, 62, 65, 67] };
// ふしは [音の高さ, 長さ(拍)] のならび。0 は休み。どの段も、最後の音をのばして休む
const FUSHI = {
  a: ['FDBCFBCF', [69, 1.5], [67, .5], [65, 2], [60, 3], [0, 1], [62, 1.5], [65, .5], [67, 2], [65, 3], [0, 1], [69, 2], [72, 2], [67, 3], [0, 1], [65, 1.5], [62, .5], [60, 2], [65, 3], [0, 1]],
  b: ['DBFCDBCF', [69, 2], [72, 2], [69, 3], [0, 1], [67, 1.5], [69, .5], [67, 2], [62, 3], [0, 1], [69, 2], [65, 2], [62, 3], [0, 1], [60, 1.5], [62, .5], [67, 2], [65, 3], [0, 1]],
  c: ['BFGDBFCF', [0, 2], [65, 2], [67, 3], [0, 1], [0, 2], [62, 2], [65, 3], [0, 1], [0, 2], [65, 2], [60, 3], [0, 1], [0, 2], [62, 1], [67, 1], [65, 3], [0, 1]],
  i: ['FBFC'], j: ['DBFC'],
};
// 段のならび。i と j は、ふしのない間
const JUN = [...'iajbicajb'], SEQ = JUN.flatMap((k, n) => { const [ch, ...l] = FUSHI[k], out = [...ch].map((c, i) => ({ c, n: n * 8 + i, l: [] })); let t = 0; for (const [m, d] of l) { if (m) out[Math.floor(t / 4 + 1e-6)].l.push([t % 4, d, m]); t += d; } return out; });
let band = null;                                    // 鳴らすための道具一式
// まるい琴の音を1つ作っておき、速さを変えて使い回す。鳴りはじめをやわらかくし、上の倍音は小さく、早く消す
function stringOf(ctx, f) {
  const sr = ctx.sampleRate, n = sr * 3.6 | 0, b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0), w = 2 * Math.PI * f / sr; let top = 0;
  for (let i = 0; i < n; i++) { const t = i / sr, up = t < .07 ? .5 - .5 * Math.cos(Math.PI * t / .07) : 1; d[i] = up * Math.min(1, (n - i) / (sr * .4)) * (Math.sin(w * i) * Math.exp(-t * 1.25) + .16 * Math.sin(2 * w * i) * Math.exp(-t * 2.6) + .035 * Math.sin(3 * w * i) * Math.exp(-t * 5)); top = Math.max(top, Math.abs(d[i])); }
  for (let i = 0; i < n; i++) d[i] /= top; return { b, f };
}
function makeBand(ctx, out) {
  const g = v => { const q = ctx.createGain(); q.gain.value = v; return q; }, lp = f => { const q = ctx.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = f; q.Q.value = .5; return q; };
  const low = lp(1500), eLow = lp(800), echo = ctx.createDelay(1), back = g(.34), wet = g(.3), koto = g(0), bass = g(0), pad = g(0);
  echo.delayTime.value = BEAT * .75; for (const q of [koto, bass, pad]) q.connect(low); koto.connect(echo); echo.connect(eLow); eLow.connect(back); back.connect(echo); eLow.connect(wet); wet.connect(low); low.connect(out);
  return { ctx, koto, bass, pad, strings: [110, 220, 440].map(f => stringOf(ctx, f)), next: 0, bar: 0, night: -1 };
}
const hz = m => 440 * 2 ** ((m - 69) / 12);
function pluck(q, to, m, t, v) { const f = hz(m), s = q.strings.reduce((a, b) => Math.abs(Math.log(b.f / f)) < Math.abs(Math.log(a.f / f)) ? b : a), o = q.ctx.createBufferSource(), g = q.ctx.createGain(); o.buffer = s.b; o.playbackRate.value = f / s.f; g.gain.value = v; o.connect(g); g.connect(to); o.start(t); }
function breathe(q, m, t, d, v) { for (const c of [-3, 3]) { const o = q.ctx.createOscillator(), g = q.ctx.createGain(); o.frequency.value = hz(m); o.detune.value = c; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d * .45); g.gain.linearRampToValueAtTime(v * .7, t + d * .8); g.gain.linearRampToValueAtTime(0, t + d * 1.35); o.connect(g); g.connect(q.pad); o.start(t); o.stop(t + d * 1.35 + .05); } }
// 1小節ぶんの音を、先に予約する。night は 0 昼 〜 1 夜
function playBar(q, n, t0, night) {
  const r = SEQ[n % SEQ.length], c = CHORD[r.c], at = b => t0 + b * BEAT + hash(n, b * 8 | 0, 5) * .02, soft = b => .88 + hash(n, b * 2, 9) * .12;
  for (const m of c.slice(1, 4)) breathe(q, m, t0, BEAT * 4, .07);
  pluck(q, q.bass, c[0] < 40 ? c[0] + 12 : c[0], at(0), .2);
  for (const [b, i] of r.l.length ? [[3, 2]] : [[1, 3], [2.5, 4 + n % 2]]) if (hash(n, b * 2, 3) > (night > .5 ? .5 : .2)) pluck(q, q.koto, c[i], at(b), .12 * soft(b));
  for (const [b, d, m] of r.l) if (night < .5 || d >= 2) pluck(q, q.koto, m, at(b), .22 * soft(b));
}
function moodOf(q, night, now) { if (Math.abs(night - q.night) < .02) return; const first = q.night < 0; q.night = night; for (const [g, v] of [[q.koto, .8 - night * .3], [q.bass, .8 - night * .2], [q.pad, 1 - night * .25]]) g.gain.setTargetAtTime(v, now, first ? 1.5 : 1.2); }
