// src/ を1つにまとめて docs/index.html を作り、docs/sw.js の版番号を新しくする
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
const at = p => new URL('../' + p, import.meta.url), read = p => readFileSync(at(p), 'utf8');

export function build() {
  const js = ['models.js', 'shisetsu.js', 'people.js', 'busho.js', 'hana.js', 'ijin.js', 'meibo.js', 'enkai.js', 'icons.js', 'music.js', 'daimei.js', 'game.js'].map(n => read('src/' + n)).join('');
  const na = JSON.parse(read('src/namae.json'));   // ゲームの名前は、ここだけで決める
  const html = read('src/shell.html').replace('<!--JS-->', () => `<script>\n(() => {\n${js}})();\n</script>`).replace('{{NAMAE_JSON}}', () => JSON.stringify(na)).replaceAll('{{NAMAE}}', () => na.name);
  const manifest = JSON.stringify({ ...JSON.parse(read('docs/manifest.webmanifest')), name: na.name, short_name: na.name }, null, 2) + '\n';
  const version = createHash('sha256').update(html + manifest).digest('hex').slice(0, 12);
  const sw = read('docs/sw.js').replace(/const VERSION = '[^']*'/, `const VERSION = '${version}'`);
  return { html, sw, version, manifest };
}
if (process.argv[1] && import.meta.url.endsWith('build.mjs') && process.argv[1].endsWith('build.mjs')) {
  const { html, sw, version, manifest } = build(); writeFileSync(at('docs/index.html'), html); writeFileSync(at('docs/manifest.webmanifest'), manifest); writeFileSync(at('docs/sw.js'), sw); console.log('版', version);
}
