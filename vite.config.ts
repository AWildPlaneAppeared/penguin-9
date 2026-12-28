import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));

/** Writes dist/sw.js with the exact list of built files, so the whole app works offline after one visit. */
function offline(): Plugin {
  let out = 'dist';
  return {
    name: 'offline', apply: 'build', configResolved(c) { out = c.build.outDir; },
    closeBundle() {
      const files = readdirSync(out, { recursive: true, withFileTypes: true }).filter(f => f.isFile() && f.name !== 'sw.js' && !f.name.startsWith('.'))
        .map(f => join(f.parentPath, f.name)).sort();
      const hash = createHash('sha256'); files.forEach(f => hash.update(f).update(readFileSync(f)));
      const list = files.map(f => relative(out, f).split(sep).join('/'));
      const code = readFileSync('src/sw.js', 'utf8').replace('__CACHE__', `penguin9-${hash.digest('hex').slice(0, 12)}`).replace('[/* files */]', JSON.stringify(['./', ...list]));
      writeFileSync(join(out, 'sw.js'), code);
    },
  };
}
export default defineConfig({ base: '/penguin-9/', define: { __VERSION__: JSON.stringify(version) }, plugins: [offline()] });
