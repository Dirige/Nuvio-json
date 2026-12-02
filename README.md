# 星影 Nuvio 采集合集

适配 Nuvio Plugin 仓库格式的国内影视采集站合集，共 21 个 provider，每站可在 Nuvio 内独立启用或禁用。

## 仓库结构

```
Nuvio-json/
├── manifest.json          # scraper/provider 注册表（Nuvio 拉取仓库时读取）
├── providers/             # 21 个站点 JS
│   ├── ikun.js
│   ├── dytt.js
│   └── ...
├── _template.js           # 通用模板，新增站点时复制替换三个常量
└── README.md
```

## Nuvio 接入步骤（侧载版）

1. 确认本仓库已公开可访问，默认分支为 `main`。
2. 打开 Nuvio → **Settings → Plugins** → **Add Repository**。
3. 粘贴 manifest 的 Raw 地址：

   ```
   https://raw.githubusercontent.com/Dirige/Nuvio-json/main/manifest.json
   ```

4. 刷新后在 provider 列表里逐个启用需要的站点。

## provider 工作方式

- 导出 `getStreams(tmdbId, mediaType, season, episode, extraTitle)`。
- 先把 ID 解析成可搜索片名，再请求采集站 `videolist`；搜索结果已带 `vod_play_url` 时直接使用，缺失时才二次请求详情。
- 返回：`{ name, title, url, quality, headers }`。

## 已做的提速处理

1. **省去重复详情请求**：搜索结果通常已经包含播放地址，不再为每个站点额外请求一次详情。
2. **元数据请求失败快速跳过**：TMDB 不可达或返回异常时直接进入空结果流程，不阻断其他站点。
3. **单请求超时**：每个站点请求上限 8 秒；慢源超时后返回空结果，避免拖住整批搜索。
4. **减少启用站点**：Nuvio 会并发调用已启用的 provider；平时只保留常用站点，等待时间会明显缩短。

## 片名与年份匹配

- 同时用主标题（`vod_name`）、剧情名（`vod_plot_name`）和别名（`vod_sub`）参与匹配，中文片名、英文别名都能命中，避免只因为译名不同而漏掉正确资源。
- 归一化后计算片名相似度；年份一致加分，年份明显不符（如同名不同季的续集）扣分；再按电影 / 剧集类型校验。
- 取综合分最高的结果；低于匹配阈值时返回空结果，不再把只沾一个通用词、标题不相关的资源展示出来。
- 续集与同名旧版靠年份和标题包含关系区分，优先选中同年份、标题一致的条目。

## TMDB ID → 片名解析

1. 若调用方在第 5 个参数传入标题，直接用标题搜索。
2. IMDb ID（`tt...`）：先 `/find` 映射到 TMDB ID 和类型，再取详情标题。
3. 纯数字 TMDB ID：按电影/剧集请求详情，取标题和年份。
4. 无法解析出标题时，该站点返回空结果，避免用 TMDB ID 硬搜出不相关资源。

### TMDB Key 配置

每个 JS 顶部内置 TMDB v3 API Key：

```js
var TMDB_API_KEY = "公开的 TMDB v3 Key";
```

默认使用参考 provider 公开携带的 Key；如需更换，可替换成自己的 TMDB v3 API Key。语言默认 `zh-CN`。

## 命名说明

- 仓库展示名：**星影 Nuvio 采集合集**
- 作者：`Dirige`

## 已知限制

1. **TMDB 不可达**：如果 App 网络无法访问 TMDB，ID→片名解析会失败；该站点会返回空结果，而不是展示不相关资源。调用方直接传入标题（第 5 个参数）时可绕过这一步。
2. **弱匹配过滤**：只有综合分达到阈值才返回结果；片名差异过大的条目会被丢弃，宁缺毋滥，代价是个别冷门资源可能需要换关键词重试。
3. **详情二次请求**：搜索结果通常已带 `vod_play_url`；模板保留按 `vod_id` 二次取详情的兜底。
4. **线路选择**：当前默认取第一条可用线路；如需列出全部线路，可返回 `parsePlayUrls` 的全部结果。
5. **反爬与 Referer**：JS 内已带移动端 UA 和 Referer；个别站点若校验 Cookie 或加密地址，需单独补解析逻辑。
6. **商店版限制**：应用商店版 Nuvio 不支持原生 Plugin；只能改用 Addon（Stremio 协议中转）路线。

## 原始站点优先级对照

- `priority: 1`：ikun、dytt、maoyan、liangzi、360zy、feifan、baofeng、xinlang、subo、uku、hongniu、ryzy、hhzy
- `priority: 5`：iqiyi、jisu、modu、zuida、wujin、guangsu、modudm
- `priority: 10`：jinying

优先级只体现在原始订阅里；Nuvio provider 排序以 manifest 顺序为准。
