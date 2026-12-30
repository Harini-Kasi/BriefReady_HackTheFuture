import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const files = ['evidenceVerifier.js', 'localAnalyzer.js'];
const targetDir = path.join(root, 'client', 'src', 'utils', 'shared');

fs.mkdirSync(targetDir, { recursive: true });

for (const file of files) {
  const src = path.join(root, 'server', 'src', 'services', file);
  const dest = path.join(targetDir, file);
  fs.copyFileSync(src, dest);
  console.log(`Synced ${file} -> client/src/utils/shared/${file}`);
}
