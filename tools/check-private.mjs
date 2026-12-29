// 公開してはいけないもの(名前、メール、鍵など)がまざっていないかを、この機器の中だけで調べる。
// 人の名前などは、公開しない private-words.txt に1行に1つ書いておくと、いっしょに調べる
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
const top = fileURLToPath(new URL('..', import.meta.url)), skip = new Set(['node_modules', '.git', 'private-words.txt']), list = join(top, 'private-words.txt');
const files = d => readdirSync(d, { withFileTypes: true }).flatMap(e => skip.has(e.name) ? [] : e.isDirectory() ? files(join(d, e.name)) : [join(d, e.name)]);
const git = a => { try { return execFileSync('git', a, { cwd: top, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return ''; } };
const rules = [
  ['メールアドレス', /[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}/gi], ['鍵やトークン', /\b(?:gh[pousr]_\w{20,}|github_pat_\w{20,}|sk-[\w-]{20,}|AKIA[0-9A-Z]{16}|AIza[\w-]{30,}|xox[abprs]-[\w-]{10,})/g],
  ['秘密鍵', /-----BEGIN [A-Z ]*PRIVATE KEY-----/g], ['パスワードなどの値', /(?:password|passwd|secret|api[_-]?key|token)["']?\s*[:=]\s*["'][^"'\s]{8,}["']/gi], ['電話番号', /\b0\d{1,3}-\d{2,4}-\d{4}\b/g],
];
const words = existsSync(list) ? readFileSync(list, 'utf8').split('\n').map(s => s.trim()).filter(Boolean) : [];
// GitHubで公開している持ち主の名前だけは、LICENSE と住所に書くので、よいことにする
for (const w of words) rules.push(['private-words.txt の言葉', new RegExp((/^[\w-]+$/.test(w) ? '(?<!\\br4-)' : '') + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi')]);
const found = [], look = (where, text) => { for (const [name, re] of rules) for (const m of text.matchAll(re)) found.push(`${where}: ${name}(${m[0].slice(0, 4)}…)`); };
for (const f of files(top)) { const b = readFileSync(f), n = relative(top, f); look('ファイル名 ' + n, n); if (/(^|[\\/])(\.env[^\\/]*|\.npmrc|\.netrc|id_(rsa|ed25519)|[^\\/]+\.(pem|key|p12|pfx))$/i.test(n)) found.push(`${n}: 鍵や設定のファイル`); look(n, b.toString('latin1').includes('\0') ? b.toString('latin1') : b.toString('utf8')); }
look('コミットの説明', git(['log', '--all', '--format=%B']).replace(/<noreply@[\w.-]+>/g, ''));   // だれの物でもない noreply はよい
for (const m of new Set(git(['log', '--all', '--format=%ae%n%ce']).split('\n').filter(Boolean))) if (!/@users\.noreply\.github\.com$|^noreply@/.test(m)) found.push(`コミットのメールが noreply ではありません(${m.slice(0, 2)}…)`);
if (found.length) { console.error('公開してはいけないものがあるかもしれません:\n' + found.join('\n')); process.exit(1); }
console.log(`公開してはいけないものは見つかりませんでした(自分で足した言葉 ${words.length}個)`); if (!words.length) console.log('private-words.txt がないので、人の名前は調べていません');
