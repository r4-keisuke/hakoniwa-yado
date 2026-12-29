// 宿の音楽: 音のファイルは使わず、下の楽ふを、その場で鳴らす。このゲームのために作った曲。
// 琴(はじく音)と低い音がずっと流れ、昼は笛、夜は鈴がふしを鳴らす。同じ和音の上なので、昼と夜がまざってもにごらない
const BEAT = 60 / 74, CHORD = { F: [41, 53, 57, 60, 65, 69], D: [38, 50, 57, 62, 65, 69], B: [46, 53, 58, 62, 65, 70], C: [36, 55, 60, 64, 67, 72], A: [45, 52, 57, 60, 64, 69], G: [43, 55, 58, 62, 65, 70] };
// ふしは [音の高さ, 長さ(拍)] のならび。0 は休み。1段は8小節
const FUSHI = {
  a: ['FDBCFABC', [0, .5], [72, .5], [77, 1], [74, .5], [72, 1.5], [69, 1], [72, .5], [74, 2.5], [0, .5], [74, .5], [79, 1], [77, .5], [74, 1.5], [72, 1], [74, .5], [67, 2.5], [0, .5], [69, .5], [72, 1], [74, .5], [77, 1.5], [79, 1], [77, .5], [72, 2.5], [0, .5], [74, .5], [72, 1], [69, .5], [67, 1.5], [69, 1], [67, .5], [65, 2.5]],
  b: ['DABFGDBC', [81, 2], [79, 1], [77, 1], [79, 1.5], [76, .5], [72, 2], [74, 1], [77, 1], [79, 2], [81, 1], [77, 1], [72, 2], [74, 1.5], [77, .5], [79, 1], [74, 1], [77, 1], [74, 1], [69, 2], [74, 1], [72, 1], [74, 1], [77, 1], [79, 3], [0, 1]],
  c: ['BCADBCFF', [0, 1], [77, 1], [74, 1], [77, 1], [79, 1.5], [74, .5], [72, 2], [0, 1], [72, 1], [69, 1], [72, 1], [74, 1.5], [72, .5], [69, 2], [0, 1], [74, 1], [77, 1], [79, 1], [81, 1.5], [79, .5], [74, 2], [72, 1], [74, 1], [77, 2], [65, 3], [0, 1]],
  i: ['FBFC'], j: ['BFGDBFCC'],
};
// 段のならび。大文字は、ふしを琴でひく。i と j は、ふしのない間
const JUN = [...'iaAbajcBaA'], SEQ = JUN.flatMap((k, n) => { const [ch, ...l] = FUSHI[k.toLowerCase()], out = []; let t = 0; const bar = q => Math.floor(q / 4 + 1e-6), rows = [...ch].map((c, i) => ({ c, n: n * 8 + i, koto: k !== k.toLowerCase(), l: [] })); for (const [m, d] of l) { if (m) rows[bar(t)].l.push([t % 4, d, m]); t += d; } return rows; });
let band = null;                                    // 鳴らすための道具一式
function pluckOf(ctx, f) {                          // 糸をはじいた音を1つ作っておき、速さを変えて使い回す
  const sr = ctx.sampleRate, N = Math.round(sr / f), n = sr * 2.4 | 0, b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0), s = new Float32Array(N); let p = 0; for (let i = 0; i < N; i++) s[i] = p = p * .74 + (hash(i, N) * 2 - 1) * .26; const m = s.reduce((x, y) => x + y) / N; for (let i = 0; i < N; i++) s[i] -= m;
  for (let i = 0; i < n; i++) { const k = i % N, v = s[k]; d[i] = v; s[k] = (v * .5 + s[(k + 1) % N] * .5) * .9965; } let top = 0; for (const v of d) top = Math.max(top, Math.abs(v)); for (let i = 0; i < n; i++) d[i] *= Math.min(1, i / 110) * Math.min(1, (n - i) / 4000) / top; return { b, f: sr / (N - .5) };
}
function makeBand(ctx, out) {
  const g = v => { const q = ctx.createGain(); q.gain.value = v; return q; }, all = g(1), low = ctx.createBiquadFilter(), echo = ctx.createDelay(1), back = g(.3), wet = g(.26), eLow = ctx.createBiquadFilter(), flute = g(0), bell = g(0), koto = g(.8), bass = g(.8), vib = ctx.createOscillator(), depth = g(7), wave = ctx.createPeriodicWave(new Float32Array(6), new Float32Array([0, 1, .16, .09, .02, .01]));
  low.type = eLow.type = 'lowpass'; low.frequency.value = 2700; eLow.frequency.value = 1700; echo.delayTime.value = BEAT * .75; for (const q of [flute, bell, koto, bass]) q.connect(all); for (const q of [flute, bell, koto]) q.connect(echo); echo.connect(eLow); eLow.connect(back); back.connect(echo); eLow.connect(wet); wet.connect(all); all.connect(low); low.connect(out); vib.frequency.value = 4.6; vib.connect(depth); vib.start();
  return { ctx, all, flute, bell, koto, bass, depth, wave, strings: [98, 196, 392, 784].map(f => pluckOf(ctx, f)), next: 0, bar: 0, night: -1 };
}
const hz = m => 440 * 2 ** ((m - 69) / 12);
function pluck(q, to, m, t, v) { const f = hz(m), s = q.strings.reduce((a, b) => Math.abs(Math.log(b.f / f)) < Math.abs(Math.log(a.f / f)) ? b : a), o = q.ctx.createBufferSource(), g = q.ctx.createGain(); o.buffer = s.b; o.playbackRate.value = f / s.f; g.gain.value = v; o.connect(g); g.connect(to); o.start(t); }
function blow(q, m, t, d) { const o = q.ctx.createOscillator(), g = q.ctx.createGain(), e = t + d * .94; o.setPeriodicWave(q.wave); o.frequency.value = hz(m); q.depth.connect(o.detune); o.detune.setValueAtTime(-28, t); o.detune.linearRampToValueAtTime(0, t + .09); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.15, t + .07); g.gain.linearRampToValueAtTime(.115, t + Math.min(.5, d * .5)); g.gain.setTargetAtTime(0, e, .07); o.connect(g); g.connect(q.flute); o.start(t); o.stop(e + .5); o.onended = () => { try { q.depth.disconnect(o.detune); } catch {} }; }
function ring(q, m, t, v) { for (const [k, a, d] of [[1, 1, 2.6], [2.76, .22, .9], [5.4, .07, .4]]) { const o = q.ctx.createOscillator(), g = q.ctx.createGain(); o.frequency.value = hz(m) * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + .006); g.gain.exponentialRampToValueAtTime(.0004, t + d); o.connect(g); g.connect(q.bell); o.start(t); o.stop(t + d); } }
// 1小節ぶんの音を、先に予約する。night は 0 昼 〜 1 夜
function playBar(q, n, t0, night) {
  const r = SEQ[n % SEQ.length], c = CHORD[r.c], at = b => t0 + b * BEAT + hash(n, b * 8 | 0, 5) * .014;
  pluck(q, q.bass, c[0] < 40 ? c[0] + 12 : c[0], at(0), .5); if (night < .6 || n % 2) pluck(q, q.bass, c[1], at(2.5), .26);
  const dayPat = [[0, 2], [.5, 3], [1, 4], [1.5, 3], [2, 5], [2.5, 3], [3, 4], [3.5, 2]], pat = night > .5 ? [[0, 2], [1, 4], [2, 3], [3, 5]] : dayPat; for (const [b, i] of pat) if (b === 0 || hash(n, b * 2, 3) > .2) pluck(q, q.koto, c[i], at(b), (b % 2 ? .13 : .18) * (.8 + hash(n, b * 2, 9) * .4) * (r.l.length ? 1 : 1.25));
  for (const [b, d, m] of r.l) { if (night < .98) r.koto ? (pluck(q, q.koto, m, at(b), .34 * (1 - night)), d > 1 && pluck(q, q.koto, m - 12, at(b), .14 * (1 - night))) : blow(q, m, at(b), d * BEAT); if (night > .02 && (d >= 1.5 || b === 0)) ring(q, m, at(b), .1); }
  if (!r.l.length && night > .3 && hash(n, 1, 8) > .35) ring(q, c[4] + 12, at(hash(n, 2, 8) > .5 ? 1 : 2), .06);
}
function moodOf(q, night, now) { if (Math.abs(night - q.night) < .02) return; const first = q.night < 0; q.night = night; for (const [g, v] of [[q.flute, 1 - night], [q.bell, night], [q.koto, .85 - night * .2], [q.bass, .85 - night * .25]]) first ? g.gain.setValueAtTime(v, now) : g.gain.setTargetAtTime(v, now, 1.2); }
