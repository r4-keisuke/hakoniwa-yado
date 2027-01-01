// npm test: 作る、保存する、うつす、電波なしで開く、新しい版に入れかわる、をためす
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import vm from 'node:vm';
import { build } from '../tools/build.mjs';
import { tameshi } from '../tools/tameshi.mjs';
import { start, wait } from './play.mjs';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('ok', m); };
const doc = p => new URL('../docs/' + p, import.meta.url), html = readFileSync(doc('index.html'), 'utf8');

題名、ホーム画面の名前、はじめの画面が、同じ名前');
  ok([...na.name].every(t => (na.ten[t] || '').split(' ').length === 18 && parseInt(na.ten[t].replace(/ /g, ''), 16)), '題名の字は、ぜんぶ点の形で持っている'); ok(made.html.includes('new File([moveCode], `${DAI.name}-') && ![made.html, made.manifest, ...['README.md', 'LICENSE', 'CLAUDE.md'].map(f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'))].some(t => /はこにわ|箱庭/.test(t)), '前の名前が、どこにも残っていない'); ok(['README.md', 'LICENSE', 'CLAUDE.md'].every(f => readFileSync(new URL('../' + f, import.meta.url), 'utf8').split('\n')[0].includes(na.name)), '説明の書類も、同じ名前'); }
// はじめの画面
{
  const q = start({ w: 1180, h: 820, dai: true }), g = q.game, vis = id => !q.$(id).hidden, txt = id => q.$(id).querySelector('span').textContent; ok(g.daimei && vis('dai') && q.win.document.body.classList.contains('daimei') && g.guests.length >= 0, '開くと、はじめの画面');
  ok(txt('tsuzuki') === 'はじめる' && !vis('erabu') && !vis('daiNa'), 'はじめての人には、「はじめる」を出す'); g.render(); q.run(3); ok(g.weather === 'sun' && !g.S.objs.some(o => !o.id), 'うしろは、晴れの庭');
  q.click('#daiOto'); ok(q.win.localStorage.getItem('onsen-yado.v2.oto') === '0' && q.$('daiOto').getAttribute('aria-pressed') === 'false' && q.$('bgm').getAttribute('aria-pressed') === 'false', '音楽を切れる'); q.click('#daiOto');
  q.click('#daiBook'); ok(q.$('book').open && g.daimei, '来た人ちょうを見られる'); q.$('book').close();
  q.click('#atarashi'); ok(q.$('atara').open && q.$('ataraL').children.length === 2, '新しい宿は、何もない庭と見本からえらぶ'); q.$('ataraL').children[0].click(); ok(!g.daimei && !vis('dai') && !q.$('atara').open && !g.S.objs.length && g.S.name === '新しい宿', '何もない庭から始まる');
  q.click('[data-cat="bath"]'); q.card('岩'); q.click('[data-act="done"]'); g.S.wx = 'snow'; g.S.toki = 'yoru'; q.click('#night'); q.click('[data-toki="yoru"]'); q.click('#wx'); q.click('[data-wx="snow"]'); const was = g.snap(), key = JSON.parse(q.saved()).cur;
  const r = start({ w: 1180, h: 820, dai: true, saved: q.saved() }), h = r.game; ok(h.daimei && r.$('tsuzuki').querySelector('span').textContent === 'つづきから' && r.$('daiNa').textContent === '新しい宿' && !r.$('erabu').hidden, '宿があれば、「つづきから」と、その宿の名前'); ok(h.weather === 'sun' && h.S.wx === 'snow' && h.S.toki === 'yoru', '夜の雪の宿も、はじめの画面では明るい');
  r.click('#tsuzuki'); r.run(1); ok(!h.daimei && h.snap() === was && h.weather === 'snow' && JSON.parse(r.saved()).cur === key, 'つづきから始めると、天気も時間も宿も、前のまま'); ok(JSON.stringify(Object.keys(JSON.parse(r.saved()))) === JSON.stringify(Object.keys(JSON.parse(q.saved()))), 'セーブの形は変わらない');
  r.click('#more'); r.click('#kaeru'); ok(h.daimei && !r.$('menu').open, 'メニューから、はじめの画面にもどれる'); r.click('#erabu'); ok(r.$('inns').open, '宿をえらべる'); r.$('innList').querySelector('.now .pick').click(); ok(!r.$('inns').open && !h.daimei && h.snap() === was, '今の宿をえらんでも始まる');
  for (const [w, t] of [[1180, 820], [820, 1180], [390, 664], [844, 340], [320, 480]]) { const z = start({ w, h: t, dai: true }); z.game.render(); ok(z.game.daimei && z.game.view.k > .3 && !z.errors.length, `画面の大きさ ${w}×${t}`); z.turn(t, w); z.click('#tsuzuki'); ok(!z.game.daimei && !z.errors.length && !z.leaks().length, `向きをかえて始める ${w}×${t}`); }
  ok(!q.errors.length && !r.errors.length && !r.leaks().length, 'はじめの画面で、まちがいなし ' + q.errors + r.errors);
}

console.log('KEKKA '+n);process.exit(0)
