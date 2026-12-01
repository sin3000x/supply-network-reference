# Contributing

1. **Edit source files only** under `data/`, `matching/`, or `sources/`. Keep `raw/` and `dist/` out of Git.
2. **Preserve ID stability**: never delete or rename an existing anchor/site/lane ID. To retire an anchor, set `"deprecated": true` and `"replaced_by": "<new-id>"`.
3. **Prefer international standards**:
   - Countries: ISO 3166-1 alpha-2 (`country:XX`)
   - Cities / Ports / Rail terminals / Border crossings: UN/LOCODE (`port:CNYTN`, `city:AEDXB`)
   - Airports: IATA 3-letter code (`airport:DXB`) with ICAO in `codes.icao`
   - Maritime features: English slug with Marine Regions `mrgid` in `codes.mrgid`
4. **Declare data provenance**: set `basis` to `verified` only when backed by real operational data or official registries; otherwise use `reference`. Include evidence or source links in your PR description.
5. **Run checks locally** before opening a PR:
   ```bash
   npm ci
   node scripts/fetch-upstream.mjs --catalog
   npm test
   ```
