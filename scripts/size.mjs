// Builds the chart alone, without React and without the page, and says how large it is compressed.
// The limit is a promise in docs/architecture.md (Q3). `npm run build` runs this, and so does every check on GitHub.
import { gzipSync } from 'node:zlib';
import { build } from 'vite';

const LIMIT = 15_000;
const [result] = await build({
  configFile: false,
  logLevel: 'error',
  build: {
    write: false,
    lib: { entry: 'src/chart/Chart.tsx', formats: ['es'] },
    rollupOptions: { external: /^react/ },
  },
});
const parts = result.output.map((file) => ({
  name: file.fileName,
  size: gzipSync(file.type === 'chunk' ? file.code : file.source).length,
}));
const total = parts.reduce((sum, p) => sum + p.size, 0);

for (const p of parts) console.log(`${p.name}: ${(p.size / 1000).toFixed(1)} kB`);
console.log(`The chart alone: ${(total / 1000).toFixed(1)} kB compressed, of ${LIMIT / 1000} kB`);
if (total > LIMIT) {
  console.error('Too large. Take something out, or change the promise in docs/architecture.md.');
  process.exit(1);
}
