// 公開する前に本物のブラウザで見るための、ためしの画面を作る。今の docs/index.html を docs/tameshi/index.html にうつす。
// 宿のセーブがまざらないように、ほぞんの名前をかえ、機器に取っておくしくみ(sw.js)は使わない。版の番号は、題名に出す
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const at = p => new URL('../' + p, import.meta.url), swap = (s, a, b) => { if (!s.includes(a)) throw Error('見つからない: ' + a); return s.replaceAll(a, () => b); };

export function tameshi(html, version) {
  let s = swap(html, 'onsen-yado.v2', 'onsen-yado.tameshi'); s = swap(s, "'serviceWorker' in navigator", 'false'); s = swap(s, 'navigator.serviceWorker', 'undefined'); s = s.replaceAll('"./', '"../').replaceAll('url(./', 'url(../');
  return swap(s, '</title>', ` ためし ${version}</title><meta name="robots" content="noindex">`);
}
if (process.argv[1]?.endsWith('tameshi.mjs')) {
  const version = readFileSync(at('docs/sw.js'), 'utf8').match(/VERSION = '(\w+)'/)[1]; mkdirSync(at('docs/tameshi/'), { recursive: true }); writeFileSync(at('docs/tameshi/index.html'), tameshi(readFileSync(at('docs/index.html'), 'utf8'), version)); console.log('ためし', version);
}
