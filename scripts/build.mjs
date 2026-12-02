import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, renameSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { catalogFiles, catalogPacks, generateCatalog, json, writeFiles } from './build-catalog.mjs';
import { validateCatalog } from './catalog-quality.mjs';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const { values } = parseArgs({ options: {
  packs: { type: 'string', default: ['core', 'topology', ...catalogPacks].join(',') },
  'previous-dir': { type: 'string' },
} });
const packs = new Set(values.packs.split(','));
for (const pack of packs) {
  if (!['core', 'topology', 'geo-raw', ...catalogPacks].includes(pack)) throw new Error(`Unknown pack: ${pack}`);
}
const DIST = join(ROOT, 'dist');
const readJson = rel => JSON.parse(readFileSync(join(ROOT, rel), 'utf8'));
const fmt = v => JSON.stringify(v, null, 2) + '\n';
const fileIntegrity = content => ({
  bytes: Buffer.byteLength(content),
  sha256: createHash('sha256').update(content).digest('hex'),
});
const topologyPaths = ['i18n/zh-names.json', 'geo/countries.geojson',
  ...readdirSync(join(ROOT, 'data/topology')).filter(name => name.endsWith('.json')).sort().map(name => 'topology/' + name)];
const upstreamSourcesPath = 'sources/upstream-datasets.json';

function computeExposure(paths) {
  const primary = paths.filter(p => p.role === 'primary');
  const all = new Set(paths.flatMap(p => p.anchors));
  const out = {};
  for (const id of [...all].sort()) {
    if (paths.every(p => p.anchors.includes(id))) out[id] = 'must';
    else if (primary.length > 0) {
      if (primary.every(p => p.anchors.includes(id))) out[id] = 'main';
      else if (primary.some(p => p.anchors.includes(id))) out[id] = 'shared';
      else out[id] = 'alt_only';
    } else {
      out[id] = 'shared';
    }
  }
  return out;
}

const pkg = readJson('package.json');
function archive(pack, base, paths) {
  const file = join(DIST, `${pkg.name}-v${pkg.version}-${pack}.tar.gz`);
  const tmp = file + '.' + process.pid;
  execFileSync('tar', ['-czf', tmp, '-C', base, ...paths], { env: { ...process.env, COPYFILE_DISABLE: '1' } });
  renameSync(tmp, file);
}

function buildCore(catalogManifest) {
  const regions = readJson('data/regions.json');
  const sites = readJson('data/sites.json');
  const lanes = readJson('data/lanes.json');
  const transferHubs = readJson('data/topology/transfer-hubs.json');
  const keywords = readJson('matching/keywords.json');

  const anchorFiles = readdirSync(join(ROOT, 'data/anchors')).filter(f => f.endsWith('.json')).sort();
  const anchors = anchorFiles
    .flatMap(f => readJson(`data/anchors/${f}`))
    .sort((a, b) => a.id.localeCompare(b.id));

  const anchorById = new Map(anchors.map(a => [a.id, a]));
  const siteById = new Map(sites.map(s => [s.id, s]));

  // Enrich lanes with computed anchor_exposure
  const enrichedLanes = lanes.map(lane => ({
    ...lane,
    modes: Object.fromEntries(
      Object.entries(lane.modes).map(([mode, m]) => [
        mode,
        { ...m, anchor_exposure: computeExposure(m.paths) },
      ]),
    ),
  }));

  // Build anchor-centric watchlist
  const acc = new Map();
  const LEVELS = ['must', 'main', 'shared', 'alt_only'];
  for (const lane of enrichedLanes) {
    for (const [mode, m] of Object.entries(lane.modes)) {
      for (const [aid, level] of Object.entries(m.anchor_exposure)) {
        if (!acc.has(aid)) {
          acc.set(aid, {
            levels: Object.fromEntries(LEVELS.map(l => [l, new Set()])),
            modes: new Set(),
            origins: new Set(),
            destinations: new Set(),
            lanes: new Set(),
          });
        }
        const entry = acc.get(aid);
        entry.levels[level].add(`${lane.id}.${mode}`);
        entry.modes.add(mode);
        entry.origins.add(lane.origin);
        entry.destinations.add(lane.destination);
        entry.lanes.add(lane.id);
      }
    }
  }

  const watchlist = [...acc.entries()]
    .map(([aid, e]) => {
      const a = anchorById.get(aid);
      const counts = Object.fromEntries(LEVELS.map(l => [l, e.levels[l].size]));
      const tier = counts.must > 0 || counts.main > 0 ? 'core' : 'secondary';
      return {
        anchor_id: aid,
        kind: a.kind,
        name: a.name,
        country: a.country ?? null,
        region: a.region ?? null,
        basis: a.basis,
        tier,
        modes: [...e.modes].sort(),
        lane_count: e.lanes.size,
        lane_mode_exposure: counts,
        origins: [...e.origins].sort(),
        destination_count: e.destinations.size,
        critical_lanes: [...new Set([...e.levels.must, ...e.levels.main].map(x => x.split('.')[0]))].sort(),
      };
    })
    .sort((a, b) =>
      (a.tier === 'core' ? 0 : 1) - (b.tier === 'core' ? 0 : 1) ||
      b.lane_mode_exposure.must - a.lane_mode_exposure.must ||
      b.lane_count - a.lane_count ||
      a.anchor_id.localeCompare(b.anchor_id),
    );

  const csvCell = v => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csvLines = [
    ['anchor_id', 'kind', 'name_en', 'name_zh', 'country', 'region', 'basis', 'tier', 'modes', 'lane_count', 'must', 'main', 'shared', 'alt_only', 'origins', 'destination_count'].join(','),
    ...watchlist.map(r => [
      r.anchor_id,
      r.kind,
      r.name.en,
      r.name.zh ?? '',
      r.country ?? '',
      r.region ?? '',
      r.basis,
      r.tier,
      r.modes.join('|'),
      r.lane_count,
      r.lane_mode_exposure.must,
      r.lane_mode_exposure.main,
      r.lane_mode_exposure.shared,
      r.lane_mode_exposure.alt_only,
      r.origins.map(o => siteById.get(o)?.name.en ?? o).join('|'),
      r.destination_count,
    ].map(csvCell).join(',')),
  ];

  const outputs = {
    'port-groups.json': fmt(readJson('data/port-groups.json')),
    'anchors.json': fmt(anchors),
    'regions.json': fmt(regions),
    'sites.json': fmt(sites),
    'lanes.json': fmt(enrichedLanes),
    'watchlist.json': fmt(watchlist),
    'watchlist.csv': csvLines.join('\n') + '\n',
  };

  const files = {};
  for (const [rel, content] of Object.entries(outputs)) {
    writeFileSync(join(DIST, rel), content, 'utf8');
    files[rel] = fileIntegrity(content);
  }
  const legalPaths = ['LICENSE', 'NOTICE'];
  const docFiles = [
    ['docs/RELEASE_README.md', 'README.md'],
    ['CHANGELOG.md', 'CHANGELOG.md'],
  ];
  for (const path of legalPaths) {
    copyFileSync(join(ROOT, path), join(DIST, path));
    files[path] = fileIntegrity(readFileSync(join(ROOT, path)));
  }
  for (const [src, dest] of docFiles) {
    copyFileSync(join(ROOT, src), join(DIST, dest));
    files[dest] = fileIntegrity(readFileSync(join(DIST, dest)));
  }
  const schemaPaths = readdirSync(join(ROOT, 'schema'))
    .filter(name => name.endsWith('.schema.json')).sort().map(name => 'schema/' + name);
  for (const path of [...schemaPaths, upstreamSourcesPath]) {
    files[path] = fileIntegrity(readFileSync(join(ROOT, path)));
  }
  for (const path of topologyPaths) {
    files[path] = fileIntegrity(readFileSync(join(ROOT, 'data', path)));
  }
  for (const { name, sha256 } of rawPackSources()) {
    files['raw/' + name] = { sha256 };
  }

  const manifest = {
    name: pkg.name,
    version: pkg.version,
    counts: {
      anchors: anchors.length,
      regions: regions.length,
      sites: sites.length,
      lanes: enrichedLanes.length,
      watchlist_anchors: watchlist.length,
      watchlist_core: watchlist.filter(r => r.tier === 'core').length,
      keyword_rules: keywords.length,
      transfer_ports: transferHubs.ports.length,
      sea_hubs: transferHubs.ports.filter(port => port.portTier !== undefined).length,
      sea_air_hubs: transferHubs.seaAirHubs.length,
      sea_air_pairs: transferHubs.seaAirHubs.reduce((count, hub) => count + hub.ports.length, 0),
      chokepoints_with_port_sides: Object.keys(transferHubs.chokepoints).length,
    },
    files: { ...files, ...catalogManifest.files },
    ...(Object.keys(catalogManifest.packs).length ? { catalogPacks: catalogManifest.packs } : {}),
  };
  writeFileSync(join(DIST, 'manifest.json'), fmt(manifest), 'utf8');
  mkdirSync(join(DIST, 'schema'), { recursive: true });
  for (const path of schemaPaths) copyFileSync(join(ROOT, path), join(DIST, path));
  mkdirSync(dirname(join(DIST, upstreamSourcesPath)), { recursive: true });
  copyFileSync(join(ROOT, upstreamSourcesPath), join(DIST, upstreamSourcesPath));
  archive('core', DIST, [...Object.keys(outputs), ...legalPaths, ...docFiles.map(([, dest]) => dest), 'manifest.json', ...schemaPaths]);
}

function buildTopology() {
  for (const path of ['LICENSE', 'NOTICE']) copyFileSync(join(ROOT, path), join(DIST, path));
  for (const path of topologyPaths) {
    mkdirSync(dirname(join(DIST, path)), { recursive: true });
    copyFileSync(join(ROOT, 'data', path), join(DIST, path));
  }
  archive('topology', DIST, ['LICENSE', 'NOTICE', ...topologyPaths]);
}

function rawPackSources() {
  return readJson(upstreamSourcesPath).filter(({ publishRaw }) => publishRaw !== false);
}

function buildGeoRaw() {
  execFileSync(process.execPath, [join(ROOT, 'scripts/fetch-upstream.mjs'), '--geo-raw', '--verify'], { stdio: 'inherit' });
  const bindings = readJson('data/topology/chokepoint-bindings.json');
  if (existsSync(join(ROOT, 'raw/marnet_searoute.geojson'))) {
    const passages = new Set(readJson('raw/marnet_searoute.geojson').features.map(f => f.properties.passage));
    for (const passage of Object.values(bindings.marnetPassage)) {
      if (!passages.has(passage)) throw new Error(`Unknown upstream MARNET passage: ${passage}`);
    }
  }
  const firs = new Set(readJson('raw/fir_boundaries.geojson').features.map(f => f.properties.id));
  for (const airspace of Object.values(bindings.airspaces)) {
    for (const fir of airspace.firs) if (!firs.has(fir)) throw new Error(`Unknown upstream FIR: ${fir}`);
  }
  archive('geo-raw', ROOT, [
    ...rawPackSources().map(({ name }) => 'raw/' + name),
    upstreamSourcesPath,
    'LICENSE',
    'NOTICE',
  ]);
}

// USTAR headers fix timestamps, owner and permissions independently of the host filesystem.
function catalogArchive(files) {
  const blocks = [];
  for (const [path, content] of Object.entries(files)) {
    const body = Buffer.from(content);
    const header = Buffer.alloc(512);
    if (Buffer.byteLength(path) > 100) throw new Error(`Catalog archive path too long: ${path}`);
    const octal = (value, offset, width) => header.write(value.toString(8).padStart(width - 1, '0'), offset, width - 1);
    header.write(path, 0, 100);
    octal(0o644, 100, 8);
    octal(0, 108, 8);
    octal(0, 116, 8);
    octal(body.length, 124, 12);
    octal(0, 136, 12);
    header.fill(32, 148, 156);
    header.write('0', 156);
    header.write('ustar', 257);
    header.write('00', 263);
    const checksum = header.reduce((sum, byte) => sum + byte, 0);
    header.write(checksum.toString(8).padStart(6, '0') + '\0 ', 148);
    blocks.push(header, body, Buffer.alloc((512 - body.length % 512) % 512));
  }
  blocks.push(Buffer.alloc(1024));
  return gzipSync(Buffer.concat(blocks), { level: 9 });
}

function buildCatalogPacks() {
  const selected = catalogPacks.filter(pack => packs.has(pack));
  const result = { packs: {}, files: {} };
  if (!selected.length) return result;

  const catalog = generateCatalog();
  const { errors, quality } = validateCatalog(catalog, readJson('data/geo/countries.geojson'));
  if (errors.length) throw new Error(errors.join('\n'));
  const { packs: catalogOutputs, diffReport } = catalogFiles(catalog, values['previous-dir']);
  const outputs = { 'catalog-diff.json': json(diffReport), 'catalog-quality.json': json(quality) };
  for (const pack of selected) {
    const archivePath = `${pkg.name}-v${pkg.version}-${pack}.tar.gz`;
    const files = catalogOutputs[pack];
    const content = catalogArchive(files);
    Object.assign(outputs, files, { [archivePath]: content });
    result.packs[pack] = { archive: archivePath, records: catalog[pack.slice(8)].records.length };
  }
  writeFiles(DIST, outputs);
  result.files = Object.fromEntries(Object.entries(outputs).map(([path, content]) => [path, fileIntegrity(content)]));
  return result;
}

mkdirSync(DIST, { recursive: true });
const catalogManifest = buildCatalogPacks();
if (packs.has('core')) buildCore(catalogManifest);
if (packs.has('topology')) buildTopology();
if (packs.has('geo-raw')) buildGeoRaw();
console.log(`Built v${pkg.version} packs in dist/: ${[...packs].join(', ')}`);
