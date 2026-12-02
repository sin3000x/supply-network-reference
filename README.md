# supply-network-reference

团队共享的供应链地理锚点、运输网络与外部风险事件参考数据仓。

所有地理锚点优先使用国际标准编码（ISO 3166-1 / ISO 3166-2 / UN/LOCODE / IATA & ICAO / Marine Regions MRGID），作为各下游分析项目（如外部事件影响评估、风险雷达、运力监控）的唯一权威数据源。

## 这里包含什么数据

| 数据模块 | 包含内容 | 规模与说明 |
|---|---|---|
| **核心地理锚点** | 人工校准的高频供应链节点与区域 | 共 **579 个**：249 个国家/地区、95 个城市、116 个港口/码头、57 个机场/枢纽群、29 个海峡咽喉与海域、16 个陆铁口岸/走廊、13 个重点设施与风险区域、4 个关键空域 |
| **全量港口与机场目录** | 随 Release 发布的标准化全球节点目录 | **18,611 个港口**（14,163 个带坐标可路由 + 4,448 个无坐标仅做编码/名称检索，含海港分级、枢纽角色与咽喉侧别）；**3,244 个机场**（有定期航班的大中型 IATA 机场，100% 含坐标与中文名，含货运枢纽与直连目的地数） |
| **供应链线路与风险暴露度** | 业务网络骨架与受影响节点清单 | **13 个**地理走廊大区、**34 个**起运/目的端点（4 起运地 + 30 目的地）、**97 条**多式联运线路（**792 条**海/空/铁/陆候选路径，按 `basis` 区分 `verified` 真实业务线路 28 条与 `reference` 参考线路 69 条），以及按节点汇总的暴露度清单（`watchlist`），可快速反查某个咽喉/港口/空域中断波及哪些线路 |
| **运输拓扑与辅助地理数据** | 路由连通与地名/边界辅助层 | 海运咽喉与空域 FIR 绑定、83 条陆铁走廊、海运中转与海空联运枢纽、9 组城市-港口映射、中英文译名索引、全球简化国界，以及许可明确的原始地理底图（机场、FIR 边界、公路网） |
| **风险事件契约与匹配规则** | 外部事件标准化与文本打标规则 | 外部风险事件输出 Schema（`event.schema.json`），以及 **123 条**可选英文新闻关键词→锚点匹配规则（`matching/keywords.json`，供风险雷达使用，不打入 `core` 包） |

一句话用法：查标准代码或做路径规划看**全量目录与拓扑**，做供应链断链评估看**核心锚点、线路与暴露度清单**，做新闻风险监测看**事件契约与关键词规则**。

## 目录结构

```text
supply-network-reference/
├── data/                         # 参考数据编辑源（JSON / GeoJSON）
│   ├── anchors/                  # 579 个核心人工校准锚点
│   │   ├── countries.json        # 249 个 ISO 3166-1 国家/地区
│   │   ├── cities.json           # 95 个主要城市（UN/LOCODE）
│   │   ├── ports.json            # 116 个核心港口与码头锚点（UN/LOCODE）
│   │   ├── airports.json         # 57 个核心机场与货运枢纽群锚点（IATA / ICAO）
│   │   ├── land.json             # 16 个铁路枢纽、陆路口岸与内陆走廊
│   │   ├── maritime.json         # 29 个海峡咽喉与海域（Marine Regions MRGID）
│   │   ├── airspace.json         # 4 个关键空域
│   │   └── places.json           # 13 个行政区划、重点设施与冲突/战略区域
│   ├── port-groups.json          # 9 组城市锚点到港口锚点列表
│   ├── catalog-rules.json        # 全量港口/机场目录筛选、分级、routable 与质量规则
│   ├── topology/                 # 咽喉绑定、陆铁走廊与中转枢纽与全货机补充航线
│   ├── i18n/zh-names.json        # UN/LOCODE 与 IATA 中文名称索引
│   ├── geo/countries.geojson     # 简化国家边界
│   ├── regions.json              # 13 个供应链地理走廊大区
│   ├── sites.json                # 34 个供应网络起运/目的端点（4 起运地 + 30 目的地）
│   └── lanes.json                # 97 条起运→目的线路及各运力方式候选路径（含 basis 区分真实/参考）
├── matching/                     # 可选（AGPL-3.0，不打入 core 包）：新闻关键词匹配规则
│   └── keywords.json
├── docs/
│   └── RELEASE_README.md         # 随 Release 打包为 README.md（含解压目录结构与字段字典）
├── schema/                       # 16 个 JSON Schema (Draft 2020-12) 契约定义
│   ├── anchor.schema.json
│   ├── catalog-port.schema.json
│   ├── catalog-airport.schema.json
│   ├── region.schema.json
│   ├── site.schema.json
│   ├── lane.schema.json
│   ├── event.schema.json         # 外部风险事件标准输出格式
│   ├── keywords.schema.json
│   ├── chokepoint-bindings.schema.json
│   ├── land-corridors.schema.json
│   ├── transfer-hubs.schema.json
│   ├── air-freighter-links.schema.json
│   ├── port-groups.schema.json
│   ├── zh-names.schema.json
│   ├── countries-geo.schema.json
│   └── upstream-datasets.schema.json
├── sources/upstream-datasets.json # 上游快照、许可信息、用途、镜像与 SHA-256
├── raw/                          # 已忽略的原始数据缓存
├── scripts/
│   ├── validate.mjs              # 数据结构、目录质量与跨文件引用校验
│   ├── build.mjs                 # 生成 dist/ 数据分包与暴露度清单
│   ├── build-catalog.mjs         # 生成全量港口/机场目录（JSON / CSV / 索引）
│   ├── catalog-quality.mjs       # 目录 Schema、边界容差、routable 与质量统计
│   ├── fetch-upstream.mjs        # 上游快照拉取（镜像优先 + 回退 + SHA-256 校验）
│   ├── verify-catalog-equivalence.mjs # 路由图逐项等价性验证
│   └── fetch.sh                  # 下游按版本与分包拉取脚本
├── LICENSE                       # 多组件许可声明（MIT / CC BY 4.0 / AGPL-3.0）
├── NOTICE                        # 第三方数据集版权与署名声明
├── LICENSES/AGPL-3.0.txt         # GNU AGPL-3.0 完整协议文本
└── dist/                         # 构建产物（core / topology / geo-raw / catalog-ports / catalog-airports，随 Release 发布）
```

## 全量港口与机场目录

除 `data/anchors/` 中的 **577 个核心人工校准锚点**外，v1.3.0 起还随 Release 发布两份全量标准目录：
- `catalog-ports`：**18,611** 个港口（其中 **14,163** 个 `routable: true`，**4,448** 个无坐标 `routable: false`）
- `catalog-airports`：**3,244** 个机场（100% 含坐标与中文名）

v1.3.0 的港口目录以 UNECE UN/LOCODE 2025-1 全部带港口功能码 `1` 的记录为底，加入锁定的 searoute 港口和人工港口锚点。坐标依次采用人工锚点、searoute 和 UNECE。缺失坐标及未知状态、行政区和中文名用 `null` 表示；`routable` 字段依据 `data/catalog-rules.json` 规则将缺少有效坐标的港口标记为 `false`（不删除记录，也不填入猜测坐标）。**`routable: false` 的港口不能用于路由计算，仅用于 UN/LOCODE 编码查询与名称检索。**官方功能码以数组存储，无法从官方快照获得时用空数组。所有历史锚点 ID 都予以保留，包括指向 `port:EGSUZ` 的废弃别名 `port:EGSUE`。四个 searoute 历史码以显式例外保留，并列入质量报告。

机场首版按现行路由器范围发布，包含具备定期航班和三字 IATA 码的大型及中型机场，以及现有机场锚点。配置放开 IATA 筛选后，符合规模和定期航班规则且只有 ICAO 的记录可使用 `airport:ICAO-<ICAO>`。航线计数按已收录机场之间的不同直连目的地计数，对双向重复航线去重，并计入配置中的货机干线。航线原始文件和 UNECE ZIP 用于本地构建，发行资产仅包含目录和允许分发的地理快照。

`records.json` 按 ID 排序。每个字段用 JSON Pointer 在 `provenance` 中查找来源，例如 `/name/zh`。人工字段标记 `curated: true`，具体核验日期缺失时使用 `verifiedAt: null`。`by-code.json` 按编码体系和代码返回 ID 数组，例如 `iata.PVG`；`catalog-ports/by-routable.json` 按 `true` / `false` 返回可路由与不可路由港口 ID 列表，亦可直接在 `records.csv` 中按 `routable` 列过滤。查到多个 ID 时可据 `deprecated` 及 `replaced_by` 解析。CSV 的数组和对象字段使用 JSON 字符串。

构建前运行 `node scripts/fetch-upstream.mjs`（或 `--catalog`）。针对无官方永久直链的上游文件（如 `unlocode-2025-1.zip`），`scripts/fetch-upstream.mjs` 支持通过 `sources/upstream-datasets.json` 的 `mirrors` 数组或环境变量 `UPSTREAM_MIRROR_BASE_URL` 优先从镜像拉取，失败时回退官方地址，并对所有候选源强制执行 SHA-256 校验。构建要求 Node.js 20+ 和 `unzip`。运行 `npm test` 后，`dist/catalog-quality.json` 列出坐标缺失、`routable` 数量与按国家缺失分布前 20 位、国家边界覆盖不足、边界距离超限和近重复点，以及中文名覆盖率。质量报告使用简化国界，保留岛屿、近海设施等需要人工复核的记录。首版差异报告 `dist/catalog-diff.json` 以 v1.2.0 的空目录为基准。后续版本在规则中设定上一版号，再以 `npm run build -- --previous-dir <解包目录>` 比较经清单校验的上一版数据。

可按指定的路由图执行逐项等价性验证。报告包含港口和机场的 ID、编码、国家和经纬度差异，以及每项归因。退出码为零代表与审定的差异一致。坐标对比容许 `1e-9°` 的浮点误差。

```bash
node scripts/verify-catalog-equivalence.mjs --graph ../multimodal-router/data/compiled/graph.json
```

## 编码规范（ID 契约）

所有地理锚点 ID 统一为 `<kind>:<standard-code-or-slug>` 格式，**ID 一经发布只增不删**（淘汰使用 `deprecated: true` + `replaced_by`）：

| `kind` | ID 示例 | 采用标准 |
|---|---|---|
| `country` | `country:CN`, `country:AE` | ISO 3166-1 alpha-2（附 alpha-3、numeric、UN M49、Wikidata） |
| `city` | `city:CNSNZ`, `city:AEDXB` | UN/LOCODE（无官方编码时用英文 slug，如 `city:jerusalem`） |
| `port` | `port:CNYTN`, `port:AEJEA` | UN/LOCODE |
| `terminal` | `terminal:HKHKG-HIT` | `<父港口 UN/LOCODE>-<码头代码>`，附 `parent` 指向港口 |
| `airport` | `airport:SZX`, `airport:DXB` | IATA 三字码（`codes` 同时提供 ICAO 四字码） |
| `airport-group` | `airport-group:us-cargo-hubs` | 英文 slug，`members` 指向具体 `airport:*` |
| `rail-terminal` | `rail-terminal:DEDUI` | UN/LOCODE |
| `border-crossing` | `border-crossing:CNAKL` | UN/LOCODE（跨界设施用 slug） |
| `chokepoint` / `sea` | `chokepoint:strait-of-hormuz`, `sea:red-sea` | 英文 slug + Marine Regions `mrgid` |
| `subdivision` | `subdivision:JP-47` | ISO 3166-2 |
| `corridor` / `airspace` / `area` / `facility` | `corridor:dammam-riyadh`, `area:gaza-strip` | 英文 slug |

每个锚点都带有 `basis` 字段区分来源可信度：
- `verified`：已对照真实口岸/业务数据或权威官方编码库核实；
- `reference`：基于公开常识推断的参考数据。

## 锚点名称

`name.zh` 和 `name.en` 只存地理或设施主名。别名、缩写、另一译名和历史检索名称放在 `aliases`，转运、绕行、边境两侧、运输方式等说明放在可选字符串 `notes`。例如，`rail-terminal:CNGGZ` 的中文主名为「广州铁路枢纽」，中欧班列始发属性记入说明。旧字段 `note` 继续受支持。

校验器在两个语言字段中拒绝半角和全角括号及 `/`。四个中文名采用精确例外：`country:CD` 刚果（金）、`country:CG` 刚果（布）、`country:CC` 科科斯（基林）群岛、`port:USNYC` 纽约/新泽西港。

## 下游接入方式

每个 Release 的模块文件名为 `supply-network-reference-<tag>-<pack>.tar.gz`。

| 分包 | 解压后的内容 |
|---|---|
| `core`（默认） | `anchors.json`、`sites.json`、含暴露等级的 `lanes.json`、`regions.json`、`watchlist.json` / `.csv`、`port-groups.json`、`schema/`、`README.md`（源自 `docs/RELEASE_README.md`，含解压目录结构与字段字典）、`CHANGELOG.md`、`LICENSE`、`NOTICE`、`manifest.json` |
| `topology` | `topology/chokepoint-bindings.json`、`topology/land-corridors.json`、`topology/transfer-hubs.json`（v1.2.0 起）、`topology/air-freighter-links.json`（v1.4.0 起）、`i18n/zh-names.json`、`geo/countries.geojson`、`LICENSE`、`NOTICE` |
| `geo-raw` | 按版本发布的地理原始快照与 `sources/upstream-datasets.json`、`LICENSE`、`NOTICE`。v1.3.0 仅包含许可明确的三个原始文件（`airports.csv`、`fir_boundaries.geojson`、`ne_10m_roads.geojson`） |
| `catalog-ports`（v1.3.0 起） | `catalog-ports/` 下的港口 JSON、CSV、`by-code.json`、`by-routable.json`、Schema、规则、来源、`LICENSE`、`NOTICE` 与分包清单 |
| `catalog-airports`（v1.3.0 起） | `catalog-airports/` 下的机场 JSON、CSV、IATA/ICAO 索引、Schema、规则、来源、`LICENSE`、`NOTICE` 与分包清单 |
| `all`（`supply-network-reference-<tag>-all.zip`，v1.3.1 起） | **一键下载全量包**：含以上全部 5 个分包以及 `catalog-quality.json`、`catalog-diff.json` |

港口组按城市锚点 ID 查找，例如 `groups["city:CNSNZ"]` 返回港口锚点 ID 数组。中文名索引按公开代码查找，每项含 `name` 和 `aliases`；相同代码优先使用已有港口或机场锚点的标准中文名，其次采用公开节点词典。索引也保留来源中的城市端点和非标准历史代码。陆铁边的 `from` / `to` 优先指向核心锚点，其余引用本文件 `nodes[].id`；`viaCoords` 按行进顺序存储经纬度。简化地图保留源文件中的空几何和特殊地区代码。

`transfer-hubs.json` 中的 `portTier` 对应海运枢纽分级，`roles` 描述应急备案中的地理角色。每组 `seaAirHubs` 按港口优先级排列，`maxDistanceKm` 校验全组锚点的大圆距离，`seaAirRoutingMaxKm` 记录现行路由的距离门槛。每个咽喉的 `insideBasin` 和 `outsideBasin` 给出侧别口径，`notes` 记录来源。

`air-freighter-links.json` 记录定期航线快照之外的补充全货机网络，每对 IATA 代码按无向航线校验。`chokepoint-bindings.json` 的 `defaultClosedAirspaces` 引用同文件的空域定义。各空域的 `detourFactor` 是可调的绕行里程系数，初值是旧模型分布导出的启发式占位值。

### 每季度刷新航线快照

1. 检查 [上游航线文件的提交记录](https://github.com/Jonty/airline-route-data/commits/master/airline_routes.json)。有新版时，将 `sources/upstream-datasets.json` 中 `airline_routes.json` 的 URL 固定到完整提交 SHA，下载原文件计算 SHA-256，并将提交的 UTC 日期写入 `dataAsOf`。
2. 运行 `node scripts/fetch-upstream.mjs` 与 `npm test`，核对机场目录变化，提交版本更新并推送对应的版本标签触发 Release。
3. 在 multimodal-router 提升 `DEFAULT_REF_VERSION`，执行 `npm run fetch:data`、`npm run build:graph`、`npm run precompute` 和 `npm test`。记录重建前后的 airnet 边数。

`manifest.json` 的 `files` 记录发布内容文件的 SHA-256。原始数据哈希来自锁定的上游清单，其余文件同时记录字节数。v1.3.0 加入两份 catalog 分包、其压缩包和构建报告的完整性记录。

### 1. 拉取锁定版本

以下命令分别同步核心包、核心与拓扑包，以及全部三个包。目标目录由脚本整体替换，每次传入下游所需的完整包列表。私有仓可通过已认证的 `gh` 下载。

```bash
./scripts/fetch.sh v1.1.0 data/supply-network-reference
./scripts/fetch.sh v1.1.0 data/supply-network-reference --packs core,topology
./scripts/fetch.sh --packs core,topology,geo-raw v1.1.0 data/supply-network-reference
./scripts/fetch.sh --packs catalog-ports,catalog-airports v1.3.0 data/catalog
```

v1.0.0 的位置参数和单包下载仍受支持。新 Release 同时提供旧命名的核心 tar.gz 和 zip。

> 本地同时开发两个仓库时，建议下游支持通过环境变量 `SUPPLY_REF_DIR` 覆盖读取目录（例如 `SUPPLY_REF_DIR=../supply-network-reference/dist`），免去反复发版。

> **企业内网 / HTTPS 代理环境**：
> - `scripts/fetch.sh` 使用 `curl`，会自动读取 `HTTP_PROXY` / `HTTPS_PROXY`。如遇代理自签证书校验失败，可通过 `CURL_CA_BUNDLE=/path/to/corp-ca.pem` 指定企业根证书。
> - 下游若使用 Node.js 24 原生 `fetch` 拉取 Release（或运行本仓 `scripts/fetch-upstream.mjs`），需加上 `NODE_USE_ENV_PROXY=1` 以启用代理环境变量；遇企业自签代理证书时，优先推荐 `NODE_EXTRA_CA_CERTS=/path/to/corp-ca.pem`，临时单次执行也可使用 `NODE_TLS_REJECT_UNAUTHORIZED=0`（勿写入全局环境变量）。

### 2. Python 读取示例

```python
import json, os
from pathlib import Path

REF_DIR = Path(os.getenv("SUPPLY_REF_DIR", "data/supply-network-reference"))

anchors = {a["id"]: a for a in json.loads((REF_DIR / "anchors.json").read_text("utf-8"))}
lanes = json.loads((REF_DIR / "lanes.json").read_text("utf-8"))

# 查询受霍尔木兹海峡影响的线路
affected = [
    (lane["id"], mode, data["anchor_exposure"]["chokepoint:strait-of-hormuz"])
    for lane in lanes
    for mode, data in lane["modes"].items()
    if "chokepoint:strait-of-hormuz" in data["anchor_exposure"]
]
```

### 3. Node.js 读取示例

```js
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const refDir = process.env.SUPPLY_REF_DIR || 'data/supply-network-reference';
const anchors = new Map(
  JSON.parse(readFileSync(join(refDir, 'anchors.json'), 'utf8')).map(a => [a.id, a]),
);
const lanes = JSON.parse(readFileSync(join(refDir, 'lanes.json'), 'utf8'));
```

## 本地校验与构建

需要 Node.js 20+ 与 tar：

```bash
npm ci             # 安装锁定版本的 Schema 校验器
npm run validate   # 校验 JSON 结构、ID 格式、编码规范与跨文件引用完整性
npm run build      # 生成 core、topology 压缩包及 dist/ 展开数据
node scripts/fetch-upstream.mjs --catalog # 按固定 URL 下载，验证 SHA-256 后写入 raw/
npm test                                 # 原始快照与依赖就绪后可离线校验和构建
node scripts/fetch-upstream.mjs --geo-raw  # 获取 geo-raw 分包所需原始文件
npm run build -- --packs geo-raw          # 验证摘要后构建原始包
```

## 版本策略

遵循语义化版本（SemVer）：
- **Patch (`1.0.x`)**：修正坐标、名称、别名、注释或补充 `codes`；
- **Minor (`1.x.0`)**：新增锚点、线路、站点或向后兼容的可选字段；
- **Major (`x.0.0`)**：删除或重命名已发布 ID、破坏性 Schema 变更。

## 许可

本项目面向**非商业**研究与参考用途，完整许可条款、免责声明与第三方署名见 [LICENSE](./LICENSE) 和 [NOTICE](./NOTICE)。

- **脚本与 Schema**（`scripts/`、`schema/`）：MIT License。
- **参考数据与衍生目录**（`data/`、`catalog-ports`、`catalog-airports`）：CC BY 4.0（非商业项目范围内使用），纳入以下标准与第三方署名：
  - **UNECE UN/LOCODE 2025-1**：© United Nations Economic Commission for Europe (UNECE)。UN/CEFACT 页脚声明标准可按 CC BY 4.0 免费使用，UN/LOCODE `/terms` 正文限制网站材料仅用于个人非商业用途且不得再分发；本非商业项目保留 UNECE 署名、记录加工与筛选来源，且不随 Release 分发原始 `unlocode-2025-1.zip`（`publishRaw: false`）。
  - **Marine Regions (VLIZ)**：`data/anchors/maritime.json` 引用 MRGID（CC BY 4.0）。
  - **VATSIM / vatspy-data-project**（`fir_boundaries.geojson`）：CC-BY-SA-4.0。
  - **OurAirports**（`airports.csv`）与 **Natural Earth**（`ne_10m_roads.geojson`、`data/geo/countries.geojson`）：Public Domain / ODC-PDDL-1.0。
- **可选关键词规则**（`matching/keywords.json`）：源自 WorldMonitor `geo-hubs`（**AGPL-3.0**），自 v1.3.0 起不再打入 `core` 发布包。
- **仅限本地构建输入**（`publishRaw: false`）：`marnet_searoute.geojson`、`ports.geojson`、`airline_routes.json`（均为 `NOASSERTION`）与 `unlocode-2025-1.zip` 仅在本地构建时由 `scripts/fetch-upstream.mjs` 拉取校验，不包含在 `geo-raw` 或任何 Release 资产中。逐项上游快照与许可详情见 [来源清单](./sources/upstream-datasets.json)。
