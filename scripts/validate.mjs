import Ajv2020 from 'ajv/dist/2020.js';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateCatalog, catalogKinds, json, writeFiles } from './build-catalog.mjs';
import { validateCatalog } from './catalog-quality.mjs';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const readJson = rel => JSON.parse(readFileSync(join(ROOT, rel), 'utf8'));

const errors = [];
const err = msg => errors.push(msg);

// 1. Validate schema files are valid JSON
for (const file of readdirSync(join(ROOT, 'schema')).filter(f => f.endsWith('.json'))) {
  try {
    readJson(`schema/${file}`);
  } catch (e) {
    err(`schema/${file}: invalid JSON (${e.message})`);
  }
}

// 2. Load & validate regions
const regions = readJson('data/regions.json');
const regionIds = new Set();
const regionOrders = new Set();
for (const r of regions) {
  if (!/^[a-z0-9-]+$/.test(r.id ?? '')) err(`region invalid id: ${r.id}`);
  if (regionIds.has(r.id)) err(`duplicate region id: ${r.id}`);
  regionIds.add(r.id);
  if (!r.name?.en || !r.name?.zh) err(`region ${r.id}: missing name.en or name.zh`);
  if (typeof r.lon !== 'number' || r.lon < -180 || r.lon > 180) err(`region ${r.id}: invalid lon`);
  if (typeof r.lat !== 'number' || r.lat < -90 || r.lat > 90) err(`region ${r.id}: invalid lat`);
  if (!Number.isInteger(r.order) || regionOrders.has(r.order)) err(`region ${r.id}: invalid/duplicate order`);
  regionOrders.add(r.order);
}

// 3. Load & validate anchors
const ID_PATTERN = /^(country:[A-Z]{2}|city:([A-Z]{2}[A-Z2-9]{3}|[a-z0-9-]+)|port:[A-Z]{2}[A-Z2-9]{3}|terminal:[A-Z]{2}[A-Z2-9]{3}-[A-Z0-9]+|airport:[A-Z]{3}|airport-group:[a-z0-9-]+|rail-terminal:[A-Z]{2}[A-Z2-9]{3}|border-crossing:([A-Z]{2}[A-Z2-9]{3}|[a-z0-9-]+)|corridor:[a-z0-9-]+|chokepoint:[a-z0-9-]+|sea:[a-z0-9-]+|airspace:[a-z0-9-]+|area:[a-z0-9-]+|subdivision:[A-Z]{2}-[A-Z0-9]{1,3}|facility:[a-z0-9-]+)$/;
const KINDS = new Set(['country', 'city', 'port', 'terminal', 'airport', 'airport-group', 'rail-terminal', 'border-crossing', 'corridor', 'chokepoint', 'sea', 'airspace', 'area', 'subdivision', 'facility']);
const BASIS = new Set(['verified', 'reference']);
const CODE_PATTERNS = {
  iso3166_alpha2: /^[A-Z]{2}$/,
  iso3166_alpha3: /^[A-Z]{3}$/,
  iso3166_numeric: /^[0-9]{3}$/,
  iso3166_2: /^[A-Z]{2}-[A-Z0-9]{1,3}$/,
  m49_subregion: /^[0-9]{3}$/,
  unlocode: /^[A-Z]{2}[A-Z2-9]{3}$/,
  iata: /^[A-Z]{3}$/,
  icao: /^[A-Z0-9]{4}$/,
  wikidata: /^Q[0-9]+$/,
};

const anchorFiles = readdirSync(join(ROOT, 'data/anchors')).filter(f => f.endsWith('.json')).sort();
const nameExceptions = new Map([
  ['country:CD', '刚果（金）'], ['country:CG', '刚果（布）'],
  ['country:CC', '科科斯（基林）群岛'], ['port:USNYC', '纽约/新泽西港'],
]);
const anchors = new Map();
const countryCodes = new Set();

for (const file of anchorFiles) {
  const list = readJson(`data/anchors/${file}`);
  if (!Array.isArray(list)) {
    err(`data/anchors/${file}: expected array`);
    continue;
  }
  for (const a of list) {
    const ctx = `${file}#${a.id}`;
    if (!ID_PATTERN.test(a.id ?? '')) err(`${ctx}: id does not match contract pattern`);
    if (anchors.has(a.id)) err(`${ctx}: duplicate anchor id`);
    anchors.set(a.id, a);
    if (!KINDS.has(a.kind)) err(`${ctx}: invalid kind ${a.kind}`);
    if (a.id && a.kind && !a.id.startsWith(`${a.kind}:`)) err(`${ctx}: id prefix does not match kind ${a.kind}`);
    if (!a.name?.en) err(`${ctx}: missing name.en`);
    for (const lang of ['en', 'zh']) {
      const name = a.name?.[lang];
      if (name !== undefined && (typeof name !== 'string' || !name.trim())) err(`${ctx}: invalid name.${lang}`);
      if (/[()（）/]/u.test(name) && !(lang === 'zh' && nameExceptions.get(a.id) === name)) {
        err(`${ctx}: annotated or dual name.${lang}: ${name}`);
      }
    }
    if (a.notes !== undefined && (typeof a.notes !== 'string' || !a.notes.trim())) err(`${ctx}: invalid notes`);
    if (!BASIS.has(a.basis)) err(`${ctx}: invalid basis ${a.basis}`);
    if (a.region !== undefined && !regionIds.has(a.region)) err(`${ctx}: unknown region ${a.region}`);
    if (a.lon !== undefined && (typeof a.lon !== 'number' || a.lon < -180 || a.lon > 180)) err(`${ctx}: invalid lon`);
    if (a.lat !== undefined && (typeof a.lat !== 'number' || a.lat < -90 || a.lat > 90)) err(`${ctx}: invalid lat`);
    if ((a.lon === undefined) !== (a.lat === undefined)) err(`${ctx}: lon and lat must both be present or absent`);
    if (a.aliases !== undefined) {
      if (!Array.isArray(a.aliases)) err(`${ctx}: aliases must be array`);
      else {
        const seen = new Set();
        for (const al of a.aliases) {
          if (seen.has(al)) err(`${ctx}: duplicate alias "${al}"`);
          seen.add(al);
          if (al === a.name?.en || al === a.name?.zh) err(`${ctx}: alias "${al}" duplicates primary name`);
        }
      }
    }
    if (a.codes) {
      for (const [k, v] of Object.entries(a.codes)) {
        if (k === 'mrgid') {
          if (!Number.isInteger(v) || v < 1) err(`${ctx}: invalid mrgid ${v}`);
        } else if (CODE_PATTERNS[k]) {
          if (typeof v !== 'string' || !CODE_PATTERNS[k].test(v)) err(`${ctx}: invalid code ${k}=${v}`);
        } else {
          err(`${ctx}: unknown code key ${k}`);
        }
      }
    }
    if (a.kind === 'country' && a.country) countryCodes.add(a.country);
  }
}

// Cross-reference checks inside anchors
for (const a of anchors.values()) {
  if (a.country && !countryCodes.has(a.country)) err(`${a.id}: unknown country ${a.country}`);
  for (const c of a.countries ?? []) {
    if (!countryCodes.has(c)) err(`${a.id}: unknown country in countries[] ${c}`);
  }
  if (a.parent && !anchors.has(a.parent)) err(`${a.id}: unknown parent ${a.parent}`);
  for (const m of a.members ?? []) {
    if (!anchors.has(m)) err(`${a.id}: unknown member ${m}`);
  }
  if (a.replaced_by && !anchors.has(a.replaced_by)) err(`${a.id}: unknown replaced_by ${a.replaced_by}`);
  if (a.deprecated && !a.replaced_by && !a.note) err(`${a.id}: deprecated anchor should specify replaced_by or note`);
}

// 4. Validate sites
const sites = readJson('data/sites.json');
const siteIds = new Set();
for (const s of sites) {
  if (siteIds.has(s.id)) err(`duplicate site id: ${s.id}`);
  siteIds.add(s.id);
  if (!['origin', 'destination'].includes(s.role)) err(`site ${s.id}: invalid role ${s.role}`);
  if (!s.id.startsWith(`${s.role}:`)) err(`site ${s.id}: id prefix must match role`);
  if (!anchors.has(s.anchor)) err(`site ${s.id}: unknown anchor ${s.anchor}`);
  if (!s.name?.en || !s.name?.zh) err(`site ${s.id}: missing name.en or name.zh`);
}

// 5. Validate lanes
const MODES = new Set(['sea', 'air', 'rail', 'road', 'local']);
const CONF = new Set(['high', 'medium', 'low']);
const ROLES = new Set(['primary', 'alternate']);
const lanes = readJson('data/lanes.json');
const laneIds = new Set();
const pathIds = new Set();

for (const l of lanes) {
  if (laneIds.has(l.id)) err(`duplicate lane id: ${l.id}`);
  laneIds.add(l.id);
  if (!siteIds.has(l.origin)) err(`lane ${l.id}: unknown origin ${l.origin}`);
  if (!siteIds.has(l.destination)) err(`lane ${l.id}: unknown destination ${l.destination}`);
  if (!BASIS.has(l.basis)) err(`lane ${l.id}: invalid basis ${l.basis}`);
  if (l.origin === 'origin:HKHKG' && !l.upstream_country) err(`lane ${l.id}: origin:HKHKG must declare upstream_country`);
  if (l.upstream_country && !countryCodes.has(l.upstream_country)) err(`lane ${l.id}: unknown upstream_country ${l.upstream_country}`);
  const modeEntries = Object.entries(l.modes ?? {});
  if (!modeEntries.length) err(`lane ${l.id}: must define at least one mode`);
  for (const [mode, m] of modeEntries) {
    if (!MODES.has(mode)) err(`lane ${l.id}: invalid mode ${mode}`);
    if (!CONF.has(m.confidence)) err(`lane ${l.id}.${mode}: invalid confidence ${m.confidence}`);
    if (!Array.isArray(m.paths) || !m.paths.length) err(`lane ${l.id}.${mode}: paths must be non-empty array`);
    for (const p of m.paths ?? []) {
      if (pathIds.has(p.id)) err(`duplicate path id: ${p.id}`);
      pathIds.add(p.id);
      if (!ROLES.has(p.role)) err(`path ${p.id}: invalid role ${p.role}`);
      if (!Array.isArray(p.anchors) || p.anchors.length < 2) err(`path ${p.id}: needs at least 2 anchors`);
      for (const aid of p.anchors ?? []) {
        if (!anchors.has(aid)) err(`path ${p.id}: unknown anchor ${aid}`);
      }
    }
  }
}

// 6. Validate optional matching keywords
const keywords = readJson('matching/keywords.json');
for (let i = 0; i < keywords.length; i++) {
  const k = keywords[i];
  if (!Array.isArray(k.anchors) || !k.anchors.length) err(`matching/keywords.json[${i}]: empty anchors`);
  for (const aid of k.anchors ?? []) {
    if (!anchors.has(aid)) err(`matching/keywords.json[${i}]: unknown anchor ${aid}`);
  }
}

const ajv = new Ajv2020();
function checked(file, schema) {
  const data = readJson(file);
  const validate = ajv.compile(readJson(`schema/${schema}.schema.json`));
  if (!validate(data)) throw new Error(`${file}: ${ajv.errorsText(validate.errors)}`);
  return data;
}
function checkAnchor(id) {
  if (!anchors.has(id)) err(`unknown anchor reference: ${id}`);
}

function transferDistanceKm(a, b) {
  const radians = Math.PI / 180;
  const dLat = (b.lat - a.lat) * radians;
  const dLon = (b.lon - a.lon) * radians;
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * radians) * Math.cos(b.lat * radians) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371.0088 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
}

function checkTransferAnchor(id) {
  const anchor = anchors.get(id);
  if (!anchor) {
    checkAnchor(id);
    return;
  }
  if (!Number.isFinite(anchor.lon) || !Number.isFinite(anchor.lat)) {
    err(`transfer-hubs: ${id} needs coordinates`);
    return;
  }
  return anchor;
}

const transferHubs = checked('data/topology/transfer-hubs.json', 'transfer-hubs');
const transferPorts = new Set();
for (const { port, region } of transferHubs.ports) {
  checkTransferAnchor(port);
  if (transferPorts.has(port)) err(`transfer-hubs: duplicate port ${port}`);
  transferPorts.add(port);
  if (!regionIds.has(region)) err(`transfer-hubs: ${port} has unknown region ${region}`);
}
const transferAirports = new Set();
for (const { airport, ports, maxDistanceKm } of transferHubs.seaAirHubs) {
  const airportAnchor = checkTransferAnchor(airport);
  if (transferAirports.has(airport)) err(`transfer-hubs: duplicate airport ${airport}`);
  transferAirports.add(airport);
  for (const port of ports) {
    const portAnchor = checkTransferAnchor(port);
    if (!airportAnchor || !portAnchor) continue;
    const distanceKm = transferDistanceKm(airportAnchor, portAnchor);
    if (distanceKm > maxDistanceKm) {
      err(`transfer-hubs: ${airport} to ${port} is ${distanceKm.toFixed(2)} km, beyond ${maxDistanceKm} km`);
    }
  }
}
for (const [id, { insidePorts, outsidePorts }] of Object.entries(transferHubs.chokepoints)) {
  checkAnchor(id);
  for (const port of [...insidePorts, ...outsidePorts]) checkTransferAnchor(port);
  const inside = new Set(insidePorts);
  for (const port of outsidePorts) {
    if (inside.has(port)) err(`transfer-hubs: ${port} is on both sides of ${id}`);
  }
}

const groups = checked('data/port-groups.json', 'port-groups');
for (const [city, ports] of Object.entries(groups)) [city, ...ports].forEach(checkAnchor);
const names = checked('data/i18n/zh-names.json', 'zh-names');
for (const [code, record] of Object.entries(names)) {
  const kind = code.length === 3 ? 'airport' : 'port';
  const canonical = anchors.get(`${kind}:${code}`)?.name.zh;
  if (canonical && canonical !== record.name) err(`${code}: translation differs from ${kind} anchor`);
  if (code.length === 5 && !['CS', 'AN'].includes(code.slice(0, 2))) checkAnchor(`country:${code.slice(0, 2)}`);
  if (record.aliases.includes(record.name)) err(`${code}: duplicate primary translation`);
}
const bindings = checked('data/topology/chokepoint-bindings.json', 'chokepoint-bindings');
Object.keys(bindings.marnetPassage).forEach(checkAnchor);
Object.keys(bindings.airspaces).forEach(checkAnchor);
for (const [source, targets] of Object.entries(bindings.coupledPassages)) {
  for (const id of [source, ...targets]) {
    if (!Object.hasOwn(bindings.marnetPassage, id)) err(`unbound coupled passage: ${id}`);
  }
}
for (const id of bindings.defaultClosedAirspaces) {
  if (!Object.hasOwn(bindings.airspaces, id)) err(`missing FIR binding: ${id}`);
}
for (const [id, { boxes = [] }] of Object.entries(bindings.airspaces)) {
  for (const b of boxes) if (b.minLon > b.maxLon || b.minLat > b.maxLat) err(`${id}: inverted airspace box`);
}

const land = checked('data/topology/land-corridors.json', 'land-corridors');
const localIds = new Set();
for (const n of land.nodes) {
  if (localIds.has(n.id) || n.id.includes(':')) err(`invalid or duplicate local node: ${n.id}`);
  localIds.add(n.id);
  if (n.refId) checkAnchor(n.refId);
  if (!countryCodes.has(n.country)) err(`${n.id}: unknown country ${n.country}`);
}
const edges = new Set();
for (const edge of land.corridors) {
  if (edges.has(edge.id)) err(`duplicate corridor: ${edge.id}`);
  edges.add(edge.id);
  for (const id of [edge.from, edge.to]) if (!localIds.has(id)) checkAnchor(id);
}

const boundaries = checked('data/geo/countries.geojson', 'countries-geo');
for (const f of boundaries.features) {
  const code = f.properties['ISO3166-1-Alpha-2'];
  if (['-99', 'XK'].includes(code)) continue;
  const iso3 = anchors.get(`country:${code}`)?.codes.iso3166_alpha3;
  if (!iso3 || iso3 !== f.properties['ISO3166-1-Alpha-3']) err(`boundary: unknown or inconsistent country codes for ${code}`);
}
const upstream = checked('sources/upstream-datasets.json', 'upstream-datasets');
for (const name of ['marnet_searoute.geojson', 'ports.geojson', 'airports.csv', 'airline_routes.json', 'fir_boundaries.geojson', 'ne_10m_roads.geojson', 'unlocode-2025-1.zip']) {
  if (!upstream.some(dataset => dataset.name === name)) err(`missing upstream dataset: ${name}`);
}

const catalog = generateCatalog();
const freighterLinks = checked('data/topology/air-freighter-links.json', 'air-freighter-links');
const airportCodes = new Set(catalog.airports.records.map(({ codes }) => codes.iata));
const freighterPairs = new Set();
for (const link of freighterLinks) {
  const key = [...link].sort().join(':');
  if (freighterPairs.has(key)) err(`air-freighter-links: duplicate undirected pair ${key}`);
  freighterPairs.add(key);
  for (const iata of link) {
    if (!airportCodes.has(iata)) err(`air-freighter-links: unknown airport ${iata}`);
  }
}
const airlineRoutes = upstream.find(({ name }) => name === 'airline_routes.json');
if (airlineRoutes) {
  const { dataAsOf, url } = airlineRoutes;
  if (!/^https:\/\/raw\.githubusercontent\.com\/Jonty\/airline-route-data\/[0-9a-f]{40}\/airline_routes\.json$/.test(url)) {
    err('airline_routes.json: URL must pin the full upstream commit SHA');
  }
  const date = new Date(dataAsOf);
  if (!Number.isFinite(+date) || date.toISOString().slice(0, 10) !== dataAsOf) {
    err('airline_routes.json: dataAsOf must be a valid UTC date');
  }
}

const { errors: catalogErrors, quality } = validateCatalog(catalog, boundaries);
errors.push(...catalogErrors);
writeFiles(join(ROOT, 'dist'), { 'catalog-quality.json': json(quality) });
for (const kind of catalogKinds) {
  const { records, routable, nonRoutable, chineseNames, chineseNameCoverage, missingCoordinates, missingBoundaries, outsideCountry, nearDuplicates } = quality[kind];
  const routableNote = kind === 'ports' ? `, ${routable} routable / ${nonRoutable} non-routable` : '';
  console.log(`Catalog ${kind}: ${records} records${routableNote}, ${chineseNames} Chinese names (${chineseNameCoverage}%), `
    + `${missingCoordinates.length} without coordinates, ${missingBoundaries.length} without country geometry, `
    + `${outsideCountry.length} outside country tolerance, ${nearDuplicates.length} near-duplicate pairs`);
}

if (errors.length) {
  console.error(`Validation failed with ${errors.length} error(s):`);
  for (const e of errors) console.error('  -', e);
  process.exit(1);
}

console.log(`Validation passed: ${anchors.size} anchors, ${regions.length} regions, ${sites.length} sites, ${lanes.length} lanes (${pathIds.size} paths), ${keywords.length} keyword rules.`);
