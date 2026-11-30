import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readFile, rename, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const raw = join(root, 'raw');
const datasets = JSON.parse(await readFile(join(root, 'sources/upstream-datasets.json'), 'utf8'));
const verifyOnly = process.argv[2] === '--verify';
if (process.argv.length > (verifyOnly ? 3 : 2)) throw new Error('Usage: node scripts/fetch-upstream.mjs [--verify]');

async function matches(path, expected) {
  const hash = createHash('sha256');
  try {
    for await (const chunk of createReadStream(path)) hash.update(chunk);
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
  return hash.digest('hex') === expected;
}

await mkdir(raw, { recursive: true });
for (const { name, url, sha256 } of datasets) {
  const path = join(raw, name);
  if (!(await matches(path, sha256))) {
    if (verifyOnly) throw new Error(`${name}: missing or SHA-256 mismatch; run node scripts/fetch-upstream.mjs`);
    const tmp = path + '.' + randomUUID();
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(300000) });
      if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
      await pipeline(response.body, createWriteStream(tmp, { flags: 'wx' }));
      if (!(await matches(tmp, sha256))) throw new Error(`${name}: SHA-256 mismatch`);
      await rename(tmp, path);
    } finally {
      await rm(tmp, { force: true });
    }
  }
  console.log(`Verified ${name} ${sha256}`);
}
