import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readFile, rename, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const raw = join(root, 'raw');
const datasets = JSON.parse(await readFile(join(root, 'sources/upstream-datasets.json'), 'utf8'));
const { values } = parseArgs({ options: {
  verify: { type: 'boolean' }, catalog: { type: 'boolean' }, 'geo-raw': { type: 'boolean' },
} });
if (values.catalog && values['geo-raw']) throw new Error('Select either --catalog or --geo-raw');
const catalogInputs = new Set(['ports.geojson', 'airports.csv', 'airline_routes.json', 'unlocode-2025-1.zip']);
const required = datasets.filter(({ name, publishRaw }) => (!values.catalog || catalogInputs.has(name))
  && (!values['geo-raw'] || publishRaw !== false));
const mirrorBase = process.env.UPSTREAM_MIRROR_BASE_URL?.replace(/\/+$/, '');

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

async function downloadAndVerify(name, candidates, sha256, dest) {
  const failures = [];
  for (const candidate of candidates) {
    const tmp = dest + '.' + randomUUID();
    try {
      const response = await fetch(candidate, { signal: AbortSignal.timeout(300000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      await pipeline(response.body, createWriteStream(tmp, { flags: 'wx' }));
      if (!(await matches(tmp, sha256))) throw new Error('SHA-256 mismatch');
      await rename(tmp, dest);
      return candidate;
    } catch (error) {
      failures.push(`${candidate}: ${error.message}`);
      console.warn(`Warning: failed ${name} from ${candidate} (${error.message})`);
    } finally {
      await rm(tmp, { force: true });
    }
  }
  throw new Error(`Failed to fetch ${name} (${sha256}):\n  ${failures.join('\n  ')}`);
}

await mkdir(raw, { recursive: true });
for (const { name, url, mirrors = [], sha256 } of required) {
  const path = join(raw, name);
  if (!(await matches(path, sha256))) {
    if (values.verify) throw new Error(`${name}: missing or SHA-256 mismatch; run node scripts/fetch-upstream.mjs`);
    const candidates = [...(mirrorBase ? [`${mirrorBase}/${name}`] : []), ...mirrors, url];
    const used = await downloadAndVerify(name, candidates, sha256, path);
    console.log(`Fetched ${name} from ${used}`);
  }
  console.log(`Verified ${name} ${sha256}`);
}
