# Changelog

All notable changes to `supply-network-reference` will be documented in this file.

## [1.5.2] - 2026-12-08

- 修复 `v1.5.0` 将中东/埃及线路升级为 `verified` 并新增 4 个目的地时，9 条香港起运线路（`HKHKG-AEDXB`、`HKHKG-SARUH`、`HKHKG-EGCAI`、`HKHKG-KWKWI`、`HKHKG-QADOH`、`HKHKG-OMMCT`、`HKHKG-BHAMH`、`HKHKG-ETADD`、`HKHKG-JOAMM`）缺失 `upstream_country: "CN"` 字段的回归问题。
- 在 `scripts/validate.mjs` 中新增校验规则，强制所有 `origin:HKHKG` 线路必须声明 `upstream_country`，防止后续版本再次遗漏。

## [1.5.1] - 2026-12-02

- 新增面向 Release 解压使用方的专用说明文档 `docs/RELEASE_README.md`，并在构建 `core` / `all.zip` 与 v1.0 兼容包时作为根目录 `README.md` 随包发布，提供与解压结构一致的目录树与全量逐文件字段字典。
- Release 工作流改为从 `dist/manifest.json` 与 `dist/catalog-quality.json` 动态读取锚点、线路与港口/机场目录统计值，避免发布页说明与实际产物不一致。

## [1.5.0] - 2026-12-02

- 线路新增必填字段 `basis`（`verified` | `reference`），并更新 `schema/lane.schema.json` 与校验器 `scripts/validate.mjs`，明确区分已核实的真实业务线路与参考线路。
- 将中东/埃及 7 国（阿联酋、沙特、科威特、卡塔尔、巴林、阿曼、埃及）共 **28 条**线路更新为真实主/备选多式联运路径（`basis: "verified"`），其余 23 个目的地（69 条线路）标记为 `basis: "reference"`。
- 新增巴林目的地站点 `destination:BHAMH`（麦纳麦）、东莞起运地站点 `origin:CNDGG`，以及核心锚点 `city:CNDGG`（东莞）与 `rail-terminal:CNDGG`（东莞西站），并为 `rail-terminal:CNGGZ` 补充「广州国际港」别名。

## [1.4.1] - 2026-12-01

- 为核心港口锚点及中文名索引补齐高频非标/历史/近邻港口代码别名（如 `AEFUJ -> AEFJR`、`CNTXG/CNXGG -> CNXIP`、`KRBUS -> KRPUS`、`VNHCM -> VNSGN`、`MYPKL -> MYPKG`、`TWKAO -> TWKHH`、`CNQDG -> CNTAO`、`CNNBO -> CNNGB`、`EGSUE -> EGSUZ`、`JOAQB -> JOAQJ`、`AESHJ -> AEMKH`、`OMMNQ -> OMSTQ`）。
- 补齐缺失的 UNECE 官方英文拼写别名（`Al Fujayrah`、`As Suways`、`Sokhna Port`）及修正后港口 `EGRAB` 的中文名（`拉斯布德兰港`）。

## [1.4.0] - 2026-12-01

- 拓扑包新增全货机补充航线清单，并为各空域及默认关闭空域记录可调绕行系数。
- 定期航线来源新增上游提交日期 `dataAsOf`，保留已核对的现行 pin 与 SHA-256。

## [1.3.1] - 2026-11-30

- GitHub Release 新增全量合集包 `supply-network-reference-<tag>-all.zip`，一次性打包全部 5 个分包（`core`、`topology`、`catalog-ports`、`catalog-airports`、`geo-raw`）及质量与差异报告，并在 Release 发布页自动生成逐文件下载说明。
- 补全 `LICENSES/AGPL-3.0.txt` 完整协议文本并更新 `README.md` 的「这里包含什么数据」总览表与完整目录结构说明。

## [1.3.0] - 2026-11-30

- 发布独立的 `catalog-ports` 和 `catalog-airports` 分包，包含 JSON、CSV、编码索引和逐字段来源。港口覆盖 UNECE UN/LOCODE 2025-1 的全部港口功能码条目，并保留 searoute 和人工锚点覆盖。机场首版沿用现行路由器的范围。所有既有锚点 ID 均保留。
- 港口目录新增 `routable` 布尔字段（规则定义于 `data/catalog-rules.json`），无有效坐标的港口标为 `false`（不删除、不填猜测坐标，仅用于编码查询和名称检索），同步输出至 `records.csv` 的 `routable` 列及 `catalog-ports/by-routable.json` 索引；质量报告 `catalog-quality.json` 新增 `routable` / `nonRoutable` 计数及缺坐标港口按国家分布前 20 位。
- 海港分级优先用 topology 的显式 1、2 级。其余人工港口为 2 级，公开港口为 3 级。显式分级港口为枢纽，枢纽、`basis=verified` 人工港口和 searoute `t=1` 港口标记为主要港口。
- 机场公开范围为有定期航班且有 IATA 码的 `large_airport` 和 `medium_airport`。大型机场和人工机场标记为主要机场，货运枢纽取配置中的 IATA 名单。航线字段仅存直连目的地数。
- 坐标质量校验使用 `data/geo/countries.geojson` 和 35 km 边界容差，同类点间距不超过 1 km 时告警。输出中文名覆盖率、首版差异报告及路由图等价性验证工具。
- 原始数据可重建性：`scripts/fetch-upstream.mjs` 支持通过 `sources/upstream-datasets.json` 的 `mirrors` 数组或环境变量 `UPSTREAM_MIRROR_BASE_URL` 优先从镜像拉取并在失败时回退官方地址，所有候选源均强制执行 SHA-256 校验。
- 许可与分发合规治理：在 `sources/upstream-datasets.json`、`LICENSE`、`NOTICE` 及 `README.md` 中明确 UNECE UN/LOCODE 2025-1 署名与非商业范围条款；将 `matching/keywords.json`（AGPL-3.0）从 `core` 发布包中移除；将 `NOASSERTION` 的 `marnet_searoute.geojson`、`ports.geojson`、`airline_routes.json` 与 `unlocode-2025-1.zip` 统一标记为 `publishRaw: false`，`v1.3.0` 的 `geo-raw` 仅包含许可明确的 `airports.csv`、`fir_boundaries.geojson`、`ne_10m_roads.geojson`，所有发布分包均随包附带 `LICENSE` 与 `NOTICE`。

## [1.2.0] - 2026-11-30

- 在 topology 包新增 `transfer-hubs.json`，记录两级海运枢纽、按优先级排列的港机配对、应急港口角色，以及霍尔木兹海峡、曼德海峡和苏伊士运河的港口侧别。
- 补充港口与机场锚点、宁波和天津城市坐标、上海港等三个港口的区域与别名，以及 46 个国家和地区的质心。保留既有锚点 ID。
- 校验港机锚点引用、配对距离和咽喉侧别。发布清单覆盖 core、topology 和 geo-raw 的内容文件 SHA-256，并记录枢纽与配对数量。

## [1.1.0] - 2026-11-29

- 清洗 35 个锚点的中英文主名，保留既有 ID、历史检索名与业务说明，增加双语标点门禁和四个精确例外。
- 新增 17 个参考锚点、9 组城市港口映射、6,556 个公开代码的中文名、13 组 MARNET 通道绑定、空域 FIR、83 条陆铁走廊及简化世界边界。新增 Schema 与跨文件引用校验。
- Release 分为 core（核心数据与港口组）、topology（拓扑、翻译与边界）及 geo-raw（六个上游原始文件及来源清单）。原始快照按提交号及 SHA-256 锁定。
- `scripts/fetch.sh v1.1.0 <目标目录> --packs core,topology,geo-raw` 可组合拉取；默认同步 core，保留 v1.0.0 下载方式。

## [1.0.0] - 2026-11-28

### Added
- Initial canonical release independent of legacy radar IDs.
- 532 geographic anchors across 8 domain files (`data/anchors/*.json`), keyed by ISO 3166-1, ISO 3166-2, UN/LOCODE, IATA/ICAO, and Marine Regions MRGID where applicable.
- 13 geographic corridor regions (`data/regions.json`).
- 32 supply endpoints (`data/sites.json`: 3 origins, 29 destinations) and 87 multi-modal lanes (`data/lanes.json`).
- Optional keyword matching layer (`matching/keywords.json`) cleanly separated from core reference data.
- JSON Schemas (`schema/*.schema.json`), including the updated `event.schema.json` contract.
- Zero-dependency validator (`scripts/validate.mjs`), dist builder (`scripts/build.mjs`), and GitHub Actions CI/Release workflows.
