# supply-network-reference

团队共享的供应链地理锚点、运输网络与外部风险事件参考数据仓。

所有地理锚点优先使用国际标准编码（ISO 3166-1 / ISO 3166-2 / UN/LOCODE / IATA & ICAO / Marine Regions MRGID），作为各下游分析项目（如外部事件影响评估、风险雷达、运力监控）的唯一权威数据源。

## 目录结构

```text
supply-network-reference/
├── data/                    # 参考数据编辑源（JSON / GeoJSON）
│   ├── anchors/
│   │   ├── countries.json   # 249 个 ISO 3166-1 国家/地区
│   │   ├── cities.json      # 94 个主要城市（UN/LOCODE）
│   │   ├── ports.json       # 92 个港口与码头（UN/LOCODE）
│   │   ├── airports.json    # 53 个机场与货运枢纽群（IATA / ICAO）
│   │   ├── land.json        # 15 个铁路枢纽、陆路口岸与内陆走廊
│   │   ├── maritime.json    # 29 个海峡咽喉与海域（Marine Regions MRGID）
│   │   ├── airspace.json    # 4 个关键空域
│   │   └── places.json      # 13 个行政区划、重点设施与冲突/战略区域
│   ├── port-groups.json     # 城市锚点到港口锚点列表
│   ├── topology/           # 咽喉绑定与陆铁走廊
│   ├── i18n/zh-names.json   # UN/LOCODE 与 IATA 中文名称索引
│   ├── geo/countries.geojson # 简化国家边界
│   ├── regions.json         # 13 个供应链地理走廊大区
│   ├── sites.json           # 32 个供应网络起运/目的端点（3 起运地 + 29 目的地）
│   └── lanes.json           # 87 条起运→目的线路及各运力方式候选路径
├── matching/                # 可选：新闻关键词与上下文别名匹配规则
│   └── keywords.json
├── schema/                  # JSON Schema (Draft 2020-12) 契约定义
│   ├── anchor.schema.json
│   ├── region.schema.json
│   ├── site.schema.json
│   ├── lane.schema.json
│   ├── event.schema.json    # 外部风险事件标准输出格式
│   └── keywords.schema.json
├── sources/upstream-datasets.json # 上游快照、许可信息、用途和 SHA-256
├── raw/                     # 已忽略的原始数据缓存
├── scripts/
│   ├── validate.mjs         # 数据结构与跨文件引用校验
│   └── build.mjs            # 生成 dist/ 数据分包与暴露度清单
└── dist/                    # 构建产物（不入库，随 GitHub Release 发布）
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
| `core`（默认） | `anchors.json`、`sites.json`、含暴露等级的 `lanes.json`、`regions.json`、`watchlist.json` / `.csv`、`matching/keywords.json`、`port-groups.json`、`schema/`、`manifest.json` |
| `topology` | `topology/chokepoint-bindings.json`、`topology/land-corridors.json`、`topology/transfer-hubs.json`（v1.2.0 起）、`i18n/zh-names.json`、`geo/countries.geojson` |
| `geo-raw` | `raw/` 下的六个原始文件与 `sources/upstream-datasets.json` 来源及校验清单 |

港口组按城市锚点 ID 查找，例如 `groups["city:CNSNZ"]` 返回港口锚点 ID 数组。中文名索引按公开代码查找，每项含 `name` 和 `aliases`；相同代码优先使用已有港口或机场锚点的标准中文名，其次采用公开节点词典。索引也保留来源中的城市端点和非标准历史代码。陆铁边的 `from` / `to` 优先指向核心锚点，其余引用本文件 `nodes[].id`；`viaCoords` 按行进顺序存储经纬度。简化地图保留源文件中的空几何和特殊地区代码。

`transfer-hubs.json` 中的 `portTier` 对应海运枢纽分级，`roles` 描述应急备案中的地理角色。每组 `seaAirHubs` 按港口优先级排列，`maxDistanceKm` 校验全组锚点的大圆距离，`seaAirRoutingMaxKm` 记录现行路由的距离门槛。每个咽喉的 `insideBasin` 和 `outsideBasin` 给出侧别口径，`notes` 记录来源。

从 v1.2.0 起，`manifest.json` 的 `files` 用解压后的相对路径记录三个包内容文件的 SHA-256。原始数据哈希来自锁定的上游清单，其余文件同时记录字节数。

### 1. 拉取锁定版本

以下命令分别同步核心包、核心与拓扑包，以及全部三个包。目标目录由脚本整体替换，每次传入下游所需的完整包列表。私有仓可通过已认证的 `gh` 下载。

```bash
./scripts/fetch.sh v1.1.0 data/supply-network-reference
./scripts/fetch.sh v1.1.0 data/supply-network-reference --packs core,topology
./scripts/fetch.sh --packs core,topology,geo-raw v1.1.0 data/supply-network-reference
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
npm test           # 依次执行 validate 与 build，可离线使用已安装的依赖
node scripts/fetch-upstream.mjs   # 按固定 URL 下载，验证 SHA-256 后写入 raw/
npm run build -- --packs geo-raw   # 重新验证六个摘要后构建原始包
```

## 版本策略

遵循语义化版本（SemVer）：
- **Patch (`1.0.x`)**：修正坐标、名称、别名、注释或补充 `codes`；
- **Minor (`1.x.0`)**：新增锚点、线路、站点或向后兼容的可选字段；
- **Major (`x.0.0`)**：删除或重命名已发布 ID、破坏性 Schema 变更。

## 许可

项目许可见 [LICENSE](./LICENSE)。原始数据沿用各自的上游条款，逐项见 [来源清单](./sources/upstream-datasets.json)。其中 `NOASSERTION` 表示上游没有明确给出对应数据文件的独立许可。
