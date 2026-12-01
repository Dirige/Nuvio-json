# 星影 Nuvio 采集合集

适配 Nuvio Plugin 仓库格式的国内影视采集站合集，共 21 个 provider，每站可在 Nuvio 内独立启用或禁用。

## 仓库结构

```
Nuvio-json/
├── manifest.json          # provider 注册表（Nuvio 拉取仓库时读取）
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
- 先把 ID 解析成可搜索片名，再请求采集站 `videolist`；取第一条结果后读取详情里的 `vod_play_url`，解析 `标题$地址#...` 格式的剧集线路。
- 返回：`{ name, title, url, quality, headers }`。

## TMDB ID → 片名解析

1. 若调用方在第 5 个参数传入标题，直接用标题搜索。
2. IMDb ID（`tt...`）：先 `/find` 映射到 TMDB ID 和类型，再取详情标题。
3. 纯数字 TMDB ID：按电影/剧集请求详情，取标题 + 年份，关键词拼成 `标题 年份`。
4. TMDB 请求失败时回退原始 ID 搜索，不阻断 provider。

### 令牌配置

每个 JS 顶部：

```js
var TMDB_ACCESS_TOKEN = "";
```

填入 TMDB v4 Read Access Token 后才会请求元数据；留空则跳过 TMDB 查询，只用 ID 关键词搜索。语言默认 `zh-CN`。

## 命名说明

- 仓库展示名：**星影 Nuvio 采集合集**
- manifest 仓库 ID：`dirige-nuvio-lite`
- 作者：`Dirige`

## 已知限制

1. **TMDB 令牌缺失**：未填 Access Token 不会报错，但 ID→片名映射会跳过；真机验证前先填令牌。
2. **详情二次请求**：搜索结果通常已带 `vod_play_url`；模板保留按 `vod_id` 二次取详情的兜底。
3. **线路选择**：当前默认取第一条可用线路；如需列出全部线路，可返回 `parsePlayUrls` 的全部结果。
4. **反爬与 Referer**：JS 内已带移动端 UA 和 Referer；个别站点若校验 Cookie 或加密地址，需单独补解析逻辑。
5. **商店版限制**：应用商店版 Nuvio 不支持原生 Plugin；只能改用 Addon（Stremio 协议中转）路线。

## 原始站点优先级对照

- `priority: 1`：ikun、dytt、maoyan、liangzi、360zy、feifan、baofeng、xinlang、subo、uku、hongniu、ryzy、hhzy
- `priority: 5`：iqiyi、jisu、modu、zuida、wujin、guangsu、modudm
- `priority: 10`：jinying

优先级只体现在原始订阅里；Nuvio provider 排序以 manifest 顺序为准。
