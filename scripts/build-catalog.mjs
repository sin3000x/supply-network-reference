import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export const root = dirname(dirname(fileURLToPath(import.meta.url)));
export const readJson = path => JSON.parse(readFileSync(join(root, path), 'utf8'));
export const json = value => JSON.stringify(value, null, 2) + '\n';
export const rules = readJson('data/catalog-rules.json');
export const catalogKinds = ['ports', 'airports'];
export const catalogPacks = catalogKinds.map(kind => 'catalog-' + kind);
const locks = readJson('sources/upstream-datasets.json');
const topologyPath = 'data/topology/transfer-hubs.json';
const translationPath = 'data/i18n/zh-names.json';
const freighterLinksPath = 'data/topology/air-freighter-links.json';
const rulesPath = 'data/catalog-rules.json';
const translations = readJson(translationPath);
const locodePattern = /^[A-Z]{2}[A-Z2-9]{3}$/;
const iataPattern = /^[A-Z]{3}$/;
const icaoPattern = /^[A-Z0-9]{4}$/;

export function integrity(content) {
  return {
    bytes: Buffer.byteLength(content),
    sha256: createHash('sha256').update(content).digest('hex'),
  };
}

function locked(name) {
  const lock = locks.find(lock => lock.name === name);
  const bytes = readFileSync(join(root, 'raw', name));
  if (integrity(bytes).sha256 !== lock?.sha256) throw new Error(`SHA-256 mismatch: raw/${name}`);
  return bytes;
}

// Both snapshots use decimal coordinates in [-180, 180], as in the router graph.
const normalizeLon = lon => ((lon + 180) % 360 + 360) % 360 - 180;
const rounded = value => +value.toFixed(4);
const nonempty = value => value?.trim() || null;
const compareText = (a, b) => a === b ? 0 : a < b ? -1 : 1;
const byId = (a, b) => compareText(a.id, b.id);

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += char;
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (quoted || ![',', '\r', '\n'].includes(char)) {
      cell += char;
    } else if (char === ',') {
      row.push(cell);
      cell = '';
    } else {
      if (char === '\r' && text[i + 1] === '\n') i++;
      rows.push([...row, cell]);
      row = [];
      cell = '';
    }
  }
  if (quoted) throw new Error('Unterminated CSV field');
  if (row.length || cell) rows.push([...row, cell]);
  return rows;
}

export function fieldPaths(value, parent = '') {
  return Object.entries(value).flatMap(([key, field]) => {
    if (!parent && key === 'provenance') return [];
    const path = parent + '/' + key.replaceAll('~', '~0').replaceAll('/', '~1');
    return field && !Array.isArray(field) && typeof field === 'object' && Object.keys(field).length
      ? fieldPaths(field, path)
      : [path];
  }).sort();
}

function record(values, source, curated = false, overrides = {}) {
  return { ...values, provenance: Object.fromEntries(fieldPaths(values).map(path =>
    [path, overrides[path] ?? { source, curated, verifiedAt: null }])) };
}

function merge(left, right) {
  const result = { ...left, ...right, provenance: { ...left.provenance, ...right.provenance } };
  for (const key of ['name', 'codes']) result[key] = { ...left[key], ...right[key] };
  result.provenance = Object.fromEntries(fieldPaths(result).map(path => [path, result.provenance[path]]));
  return result;
}

function derived(recordValue, key, value, source, curated = false) {
  recordValue[key] = value;
  for (const path of fieldPaths({ [key]: value })) {
    recordValue.provenance[path] = { source, curated, verifiedAt: null };
  }
}

function addChineseName(entry, code) {
  const name = translations[code]?.name;
  if (!name) return;
  entry.name.zh = name;
  entry.provenance['/name/zh'] = { source: translationPath, curated: false, verifiedAt: null };
}

function unCoordinates(value) {
  const match = /^(\d{2})(\d{2})([NS])\s+(\d{3})(\d{2})([EW])$/.exec(value);
  if (!match) return { lon: null, lat: null };
  const [, latDegrees, latMinutes, ns, lonDegrees, lonMinutes, ew] = match;
  const lat = (+latDegrees + +latMinutes / 60) * (ns === 'S' ? -1 : 1);
  const lon = (+lonDegrees + +lonMinutes / 60) * (ew === 'W' ? -1 : 1);
  return +latMinutes < 60 && +lonMinutes < 60 && Math.abs(lat) <= 90 && Math.abs(lon) <= 180
    ? { lon: rounded(lon), lat: rounded(lat) }
    : { lon: null, lat: null };
}

function officialPorts() {
  const source = 'unlocode-2025-1.zip';
  locked(source);
  const entries = new Map();
  const officialIds = new Set();
  for (const part of [1, 2, 3]) {
    const csv = execFileSync('unzip', ['-p', join(root, 'raw', source), `release/csv/UNLOCODE CodeListPart${part}.csv`],
      { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
    for (const [change, country, code, name, ascii, subdivision, functions, status, , , coords] of parseCsv(csv)) {
      const unlocode = country + code;
      if (!code) continue;
      if (!locodePattern.test(unlocode)) {
        if (functions?.includes(rules.port.functionCode)) throw new Error(`Invalid UNECE port code: ${unlocode}`);
        continue;
      }
      const id = 'port:' + unlocode;
      const functionCodes = [...new Set(functions.replaceAll('-', ''))];
      const isPort = functionCodes.includes(rules.port.functionCode);
      if (isPort) officialIds.add(id);
      const point = unCoordinates(coords);
      // Prefer the port row when a code has multiple functions across separate rows.
      const rank = Number(isPort) * 4 + Number(change !== 'X') * 2 + Number(point.lon !== null);
      if ((entries.get(id)?.rank ?? -1) >= rank) continue;
      entries.set(id, { rank, value: record({
        id, kind: 'port', codes: { unlocode }, name: { en: ascii || name || unlocode, zh: null },
        country, subdivision: subdivision === '-' ? null : nonempty(subdivision), ...point,
        functions: functionCodes, status: nonempty(status),
      }, source) });
    }
  }
  return { entries, officialIds };
}

function readAnchors(kind) {
  const path = `data/anchors/${kind}s.json`;
  return readJson(path).filter(anchor => anchor.kind === kind)
    .map(anchor => [anchor.id, record(anchor, path, true)]);
}

function buildPorts() {
  const { entries: official, officialIds } = officialPorts();
  const source = 'ports.geojson';
  const seaPoints = new Map();
  const corrections = [];
  const repeated = new Set();
  for (const feature of JSON.parse(locked(source)).features) {
    const { port, name, t } = feature.properties;
    const rawCode = port?.trim().toUpperCase();
    const correction = rules.port.sourceCodeCorrections[rawCode];
    const unlocode = correction?.unlocode ?? rawCode;
    if (correction) {
      const officialPort = official.get('port:' + unlocode)?.value;
      if (officialPort?.name.en !== name) throw new Error(`Cannot confirm searoute correction for ${rawCode}`);
      corrections.push({ rawCode, unlocode, name, reason: correction.reason });
    }
    if (!locodePattern.test(unlocode) && !Object.hasOwn(rules.port.legacySourceCodes, unlocode)) {
      throw new Error(`Unrecognized searoute code: ${unlocode}`);
    }
    const id = 'port:' + unlocode;
    const [lon, lat] = feature.geometry.coordinates;
    if (seaPoints.has(id)) repeated.add(id);
    const major = t === rules.port.majorSourceTier || Boolean(seaPoints.get(id)?.major);
    seaPoints.set(id, { major, value: record({
      id, kind: 'port', codes: { unlocode }, name: { en: name || unlocode, zh: null },
      country: unlocode.slice(0, 2), lon: rounded(normalizeLon(lon)), lat: rounded(lat),
    }, source, false, correction ? Object.fromEntries(['/id', '/codes/unlocode'].map(path =>
      [path, official.get(id).value.provenance[path]])) : {}) });
  }
  const topology = readJson(topologyPath);
  const hubs = new Map(topology.ports.map(port => [port.port, port]));
  const sides = new Map();
  for (const [chokepoint, { insidePorts, outsidePorts }] of Object.entries(topology.chokepoints).sort()) {
    for (const id of [...insidePorts, ...outsidePorts]) {
      if (!sides.has(id)) sides.set(id, {});
      sides.get(id)[chokepoint] = insidePorts.includes(id) ? 'inside' : 'outside';
    }
  }
  const anchors = new Map(readAnchors('port'));
  const ids = new Set([...officialIds, ...seaPoints.keys(), ...anchors.keys()]);
  const records = [...ids].map(id => {
    const anchor = anchors.get(id);
    const seaPoint = seaPoints.get(id);
    const un = official.get(id)?.value ?? official.get('port:' + anchor?.codes.unlocode)?.value;
    let port = un ?? record({ subdivision: null, status: null, functions: [],
      ...(anchor && !seaPoint ? { name: { zh: null } } : {}) }, rulesPath);
    port = merge(port, seaPoint?.value ?? { provenance: {} });
    addChineseName(port, id.slice(5));
    if (anchor) port = merge(port, anchor);

    const hub = hubs.get(id);
    const isHub = hub?.portTier !== undefined;
    const routable = rules.port.routableRequiresCoordinates ? port.lon !== null && port.lat !== null : true;
    derived(port, 'portTier', hub?.portTier ?? rules.port.tier[anchor ? 'curated' : 'default'],
      isHub ? topologyPath : rulesPath, isHub);
    derived(port, 'roles', hub?.roles ?? [], hub ? topologyPath : rulesPath, Boolean(hub));
    derived(port, 'chokepointSide', sides.get(id) ?? {}, sides.has(id) ? topologyPath : rulesPath, sides.has(id));
    derived(port, 'isMajor', isHub || Boolean(seaPoint?.major || anchor?.basis === rules.port.majorAnchorBasis), rulesPath);
    derived(port, 'isHub', isHub, isHub ? topologyPath : rulesPath, isHub);
    derived(port, 'routable', routable, rulesPath);
    return port;
  }).sort(byId);
  return { records, officialIds, seaPoints, repeated, corrections };
}

function buildAirports() {
  const source = 'airports.csv';
  const [headers, ...rows] = parseCsv(locked(source).toString('utf8'));
  const columns = Object.fromEntries(headers.map((header, i) => [header, i]));
  const get = (row, key) => row[columns[key]];
  const anchors = new Map(readAnchors('airport'));
  const airports = new Map();
  const config = rules.airport;
  const sizeClasses = new Set(config.includedSizeClasses);
  const majorSizes = new Set(config.majorSizeClasses);
  const cargoHubs = new Set(config.cargoHubIata);
  for (const row of rows) {
    const sizeClass = get(row, 'type');
    const scheduledService = get(row, 'scheduled_service') === 'yes';
    const rawIata = nonempty(get(row, 'iata_code'))?.toUpperCase();
    const rawIcao = nonempty(get(row, 'icao_code'))?.toUpperCase();
    const iata = iataPattern.test(rawIata) ? rawIata : null;
    const icao = icaoPattern.test(rawIcao) ? rawIcao : null;
    if (!iata && !icao) continue;
    const id = iata ? 'airport:' + iata : 'airport:ICAO-' + icao;
    if (!anchors.has(id) && (!sizeClasses.has(sizeClass) || (config.scheduledOnly && !scheduledService)
      || (config.requireIata && !iata))) continue;
    const lon = nonempty(get(row, 'longitude_deg'));
    const lat = nonempty(get(row, 'latitude_deg'));
    if (lon === null || lat === null || !Number.isFinite(+lon) || !Number.isFinite(+lat)) {
      throw new Error(`Missing or invalid OurAirports coordinates: ${id}`);
    }
    airports.set(id, record({
      id, kind: 'airport', codes: { iata, icao }, name: { en: get(row, 'name'), zh: null },
      country: get(row, 'iso_country'), municipality: nonempty(get(row, 'municipality')),
      lon: rounded(normalizeLon(+lon)), lat: rounded(+lat), sizeClass, scheduledService,
    }, source));
  }
  const routes = JSON.parse(locked('airline_routes.json'));
  const byIata = new Set([...airports.values()].map(entry => entry.codes.iata).filter(Boolean));
  for (const entry of anchors.values()) if (entry.codes.iata) byIata.add(entry.codes.iata);
  const neighbors = new Map([...byIata].map(code => [code, new Set()]));
  const addRoute = (a, b) => {
    if (a === b || !neighbors.has(a) || !neighbors.has(b)) return;
    neighbors.get(a).add(b);
    neighbors.get(b).add(a);
  };
  for (const [origin, { routes: destinations }] of Object.entries(routes)) {
    const from = origin.trim().toUpperCase();
    if (!neighbors.has(from)) continue;
    for (const route of destinations ?? []) addRoute(from, route.iata?.trim().toUpperCase());
  }
  for (const [from, to] of readJson(freighterLinksPath)) addRoute(from, to);

  return [...new Set([...airports.keys(), ...anchors.keys()])].map(id => {
    const anchor = anchors.get(id);
    let entry = airports.get(id) ?? record({
      name: { zh: null }, codes: { iata: null, icao: null },
      municipality: null, sizeClass: null, scheduledService: null,
    }, rulesPath);
    addChineseName(entry, id.slice(8));
    if (anchor) entry = merge(entry, anchor);
    const { iata } = entry.codes;
    const cargoHub = cargoHubs.has(iata);
    derived(entry, 'isMajor', Boolean((anchor && config.curatedIsMajor) || majorSizes.has(entry.sizeClass)), rulesPath);
    derived(entry, 'cargoHub', cargoHub, rulesPath);
    derived(entry, 'isHub', cargoHub, rulesPath);
    derived(entry, 'routeCount', neighbors.get(iata)?.size ?? 0, 'airline_routes.json + ' + freighterLinksPath);
    return entry;
  }).sort(byId);
}

export function generateCatalog() {
  return { ports: buildPorts(), airports: { records: buildAirports() } };
}

export function codeIndex(records) {
  const index = {};
  for (const { id, codes } of records) {
    for (const [kind, code] of Object.entries(codes)) {
      if (!code) continue;
      if (!index[kind]) index[kind] = {};
      if (!index[kind][code]) index[kind][code] = [];
      index[kind][code].push(id);
    }
  }
  return Object.fromEntries(Object.entries(index).sort().map(([kind, table]) =>
    [kind, Object.fromEntries(Object.entries(table).sort())]));
}

function csvCell(value) {
  const text = typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value ?? '');
  return /[",\r\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text;
}

const csvColumns = {
  ports: ['unlocode', 'routable', 'subdivision', 'functions', 'status', 'portTier', 'roles', 'chokepointSide'],
  airports: ['iata', 'icao', 'municipality', 'sizeClass', 'scheduledService', 'routeCount', 'cargoHub'],
};
function catalogCsv(kind, records) {
  const common = ['id', 'name.en', 'name.zh', 'country', 'lon', 'lat', 'isMajor', 'isHub'];
  const metadata = ['basis', 'aliases', 'notes', 'note', 'region', 'parent', 'deprecated', 'replaced_by', 'provenance'];
  const columns = [...common, ...csvColumns[kind], ...metadata];
  const rows = records.map(entry => {
    const values = { ...entry, ...entry.codes, 'name.en': entry.name.en, 'name.zh': entry.name.zh };
    return columns.map(column => csvCell(values[column])).join(',');
  });
  return [columns.join(','), ...rows].join('\n') + '\n';
}

function stable(value) {
  if (!value || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(stable);
  return Object.fromEntries(Object.keys(value).sort().map(key => [key, stable(value[key])]));
}

function diff(previous, current) {
  const before = new Map(previous.map(entry => [entry.id, entry]));
  const after = new Map(current.map(entry => [entry.id, entry]));
  const added = [];
  const deleted = [];
  const changed = [];
  for (const id of [...new Set([...before.keys(), ...after.keys()])].sort()) {
    if (!before.has(id)) added.push(id);
    else if (!after.has(id)) deleted.push(id);
    else {
      const a = before.get(id);
      const b = after.get(id);
      const fields = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()
        .filter(field => JSON.stringify(stable(a[field])) !== JSON.stringify(stable(b[field])));
      if (fields.length) changed.push({ id, fields });
    }
  }
  return Object.fromEntries(Object.entries({ added, deleted, changed }).map(([type, entries]) =>
    [type, { count: entries.length, examples: entries.slice(0, rules.quality.sampleSize) }]));
}

export function catalogFiles(catalog, previousDir) {
  const version = readJson('package.json').version;
  const previous = rules.previous;
  if (!previousDir && previous.hasCatalog) throw new Error('Missing --previous-dir for catalog diff');
  const reports = {};
  const packs = {};
  for (const kind of catalogKinds) {
    const pack = 'catalog-' + kind;
    const { records } = catalog[kind];
    const schemaPath = `schema/catalog-${kind.slice(0, -1)}.schema.json`;
    const files = {
      [`${pack}/records.json`]: json(records),
      [`${pack}/records.csv`]: catalogCsv(kind, records),
      [`${pack}/by-code.json`]: json(codeIndex(records)),
      ...(kind === 'ports' ? {
        [`${pack}/by-routable.json`]: json({
          true: records.filter(entry => entry.routable).map(entry => entry.id),
          false: records.filter(entry => !entry.routable).map(entry => entry.id),
        }),
      } : {}),
      [`${pack}/schema.json`]: readFileSync(join(root, schemaPath)),
      [`${pack}/rules.json`]: readFileSync(join(root, rulesPath)),
      [`${pack}/sources.json`]: json(locks.filter(({ name }) => (kind === 'ports'
        ? ['ports.geojson', 'unlocode-2025-1.zip'] : ['airports.csv', 'airline_routes.json']).includes(name))),
      [`${pack}/LICENSE`]: readFileSync(join(root, 'LICENSE')),
      [`${pack}/NOTICE`]: readFileSync(join(root, 'NOTICE')),
    };
    const previousRecords = previousDir
      ? JSON.parse(readFileSync(join(previousDir, pack, 'records.json'), 'utf8')) : [];
    if (previousDir) {
      const baseline = JSON.parse(readFileSync(join(previousDir, pack, 'manifest.json'), 'utf8'));
      if (baseline.version !== previous.version
        || baseline.files[`${pack}/records.json`].sha256 !== integrity(readFileSync(join(previousDir, pack, 'records.json'))).sha256) {
        throw new Error(`Invalid ${pack} baseline: expected intact v${previous.version} records`);
      }
    }
    reports[kind] = diff(previousRecords, records);
    files[`${pack}/manifest.json`] = json({ version, pack, count: records.length,
      files: Object.fromEntries(Object.entries(files).map(([path, content]) => [path, integrity(content)])) });
    packs[pack] = files;
  }
  return { packs, diffReport: { previous, version, ...reports } };
}

export function writeFiles(directory, files) {
  for (const [path, content] of Object.entries(files)) {
    const output = join(directory, path);
    mkdirSync(dirname(output), { recursive: true });
    const staged = output + '.' + randomUUID();
    try {
      writeFileSync(staged, content, { flag: 'wx' });
      renameSync(staged, output);
    } finally {
      rmSync(staged, { force: true });
    }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { 'previous-dir': { type: 'string' }, out: { type: 'string', default: join(root, 'dist') } } });
  const { packs, diffReport } = catalogFiles(generateCatalog(), values['previous-dir']);
  writeFiles(values.out, { ...packs['catalog-ports'], ...packs['catalog-airports'], 'catalog-diff.json': json(diffReport) });
  console.log(`Wrote catalog records, CSV, code indexes, manifests and diff to ${values.out}`);
}
