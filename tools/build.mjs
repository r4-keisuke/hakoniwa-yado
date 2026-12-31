// src/ を1つにまとめて docs/index.html を作り、docs/sw.js の版番号を新しくする
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
const at = p => new URL('../' + p, import.meta.url), read = p => readFileSync(at(p), 'utf8');

export function build() {
  const js = ['models.js', 'shisetsu.js', 'people.js', 'busho.js', 'hana.js', 'ijin.js', 'meibo.js', 'enkai.js', 'icons.js', 'music.js', 'game.js'].map(n => read('src/' + n)).join('');
  const html = read('src/shell.html').replace('<!--JS-->', () => `<script>\n(() => {\n${js}})();\n</script>`);
  const version = createHash('sha256').update(html + read('docs/manifest.webmanifest')).digest('hex').slice(0, 12);
  const sw = read('docs/sw.js').replace(/const VERSION = '[^']*'/, `const VERSION = '${version}'`);
  return { html, sw, version };
}
if (process.argv[1] && import.meta.url.endsWith('build.mjs') && process.argv[1].endsWith('build.mjs')) {
  const { html, sw, version } = build(); writeFileSync(at('docs/index.html'), html); writeFileSync(at('docs/sw.js'), sw); console.log('版', version);
}
