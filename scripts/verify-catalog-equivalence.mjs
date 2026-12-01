import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { catalogKinds, generateCatalog, integrity, json, readJson, root, rules, writeFiles } from './build-catalog.mjs';

const { values } = parseArgs({ options: {
  graph: { type: 'string' }, out: { type: 'string', default: join(root, 'dist') },
  catalog: { type: 'string', default: join(root, 'dist') },
} });
if (!values.graph) throw new Error('Usage: node scripts/verify-catalog-equivalence.mjs --graph <router-graph.json>');

const graphBytes = readFileSync(values.graph);
const graph = JSON.parse(graphBytes);
const source = generateCatalog();
const config = rules.equivalence;
const report = {
  graphVersion: graph.graphVersion, refVersion: graph.refVersion,
  routerBaselineCommit: config.routerCommit, graphSha256: integrity(graphBytes).sha256,
  coordinateToleranceDegrees: config.coordinateToleranceDegrees,
  modes: {},
};
let failed = false;

for (const kind of catalogKinds) {
  const singular = kind.slice(0, -1);
  const isPort = kind === 'ports';
  const code = isPort ? 'unlocode' : 'iata';
  const records = JSON.parse(readFileSync(join(values.catalog, 'catalog-' + kind, 'records.json'), 'utf8'));
  const byId = new Map(records.map(entry => [entry.id, entry]));
  const routerNodes = graph.nodes.filter(entry => entry.type === singular);
  const routerById = new Map(graph.nodes.map(entry => [entry.id, entry]));
  const anchorIds = new Set(readJson(`data/anchors/${kind}.json`).map(entry => entry.id));
  const catalogOnly = new Set(byId.keys());
  const differences = [];
  let matched = 0;
  for (const node of routerNodes) {
    const id = `${singular}:${node.id}`;
    const entry = byId.get(id);
    catalogOnly.delete(id);
    if (!entry) {
      differences.push({ id, type: 'missing', router: node.id, reason: null });
      continue;
    }
    const expected = { code: node.code, country: node.country, lon: node.lon, lat: node.lat };
    const actual = { code: entry.codes[code], country: entry.country, lon: entry.lon, lat: entry.lat };
    let differs = false;
    for (const [field, routerValue] of Object.entries(expected)) {
      const value = actual[field];
      const isCoordinate = field === 'lat' || field === 'lon';
      if (isCoordinate && value !== null && Math.abs(routerValue - value) <= config.coordinateToleranceDegrees) continue;
      if (value === routerValue) continue;
      differs = true;
      let reason = null;
      if (isCoordinate && entry.provenance['/' + field]?.curated && anchorIds.has(id)) {
        reason = 'curated-coordinate';
      } else if (isCoordinate && isPort && source.ports.repeated.has(id)) {
        reason = 'searoute-duplicate-coordinate';
      }
      differences.push({ id, type: 'field', field, router: routerValue, catalog: value, reason });
    }
    if (!differs) matched++;
  }
  for (const id of [...catalogOnly].sort()) {
    const entry = byId.get(id);
    const router = routerById.get(id.slice(singular.length + 1));
    let reason = null;
    if (isPort) {
      if (router?.functions?.includes('port')) reason = 'router-other-node-type';
      else if (entry.deprecated && entry.replaced_by) reason = 'deprecated-anchor';
      else if (config.routerLegacyUmbrellaCodes.includes(entry.codes.unlocode)) reason = 'router-legacy-city-code';
      else if (source.ports.corrections.some(correction => correction.unlocode === entry.codes.unlocode)) reason = 'corrected-searoute-code';
      else if (source.ports.seaPoints.has(id)) reason = 'searoute-outside-router-selection';
      else if (anchorIds.has(id)) reason = 'curated-anchor';
      else if (source.ports.officialIds.has(id)) reason = 'official-port-only';
    }
    differences.push({ id, type: 'additional', code: entry.codes[code],
      ...(router ? { routerNodeType: router.type } : {}), reason });
  }
  const reasons = {};
  for (const { reason } of differences) reasons[reason ?? 'unexplained'] = (reasons[reason ?? 'unexplained'] ?? 0) + 1;
  const complete = routerNodes.length === config.expectedCounts[kind]
    && new Set(routerNodes.map(node => node.id)).size === routerNodes.length
    && records.length === byId.size && !differences.some(({ reason }) => !reason);
  report.modes[kind] = { router: routerNodes.length, catalog: records.length, matched, reasons, differences, complete };
  failed ||= !complete;
}
report.reasons = {
  'curated-coordinate': 'Catalog uses the supply-network-reference anchor. Router uses a different coordinate from a public row or its routing overrides.',
  'searoute-duplicate-coordinate': 'Several searoute points share the code. Catalog uses the last point, and the router uses the last point that it registers after maritime snapping.',
  'router-other-node-type': 'The router combines the port with another node type. The catalog keeps an independent port ID.',
  'deprecated-anchor': 'The catalog preserves the deprecated anchor ID and its replacement reference.',
  'router-legacy-city-code': 'The router skips this legacy city code during searoute ingest. The catalog preserves the port record.',
  'corrected-searoute-code': 'The official code corrects a malformed searoute code that the router skips.',
  'searoute-outside-router-selection': `The point is in searoute and absent from the typed router ports. The catalog skips the router's MARNET eligibility filter (maximum snap distance ${config.routerPortSnapKm} km).`,
  'curated-anchor': 'The catalog guarantees the curated anchor ID even when the router omits it.',
  'official-port-only': 'UNECE assigns port function 1. The code lies outside the searoute and anchor inputs to the router port graph.',
};
const fingerprint = integrity(json({ graphVersion: report.graphVersion, refVersion: report.refVersion,
  modes: Object.fromEntries(catalogKinds.map(kind => [kind, report.modes[kind].differences])) })).sha256;
report.differenceSha256 = fingerprint;
const expectedFingerprint = config.acceptedDifferenceSha256;
report.passed = !failed && Boolean(expectedFingerprint) && expectedFingerprint === fingerprint;
writeFiles(values.out, { 'catalog-equivalence.json': json(report) });
for (const kind of catalogKinds) {
  const { router, matched, reasons } = report.modes[kind];
  console.log(`${kind}: ${matched}/${router} router rows match, differences ${JSON.stringify(reasons)}`);
}
console.log(`Difference SHA-256: ${fingerprint}`);
if (!report.passed) process.exitCode = 1;
