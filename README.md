Nuvio Providers（255432 Lite 合集）

把 https://json.255432.xyz/?format=1&source=lite 返回的 21 个 TVBox / MacCMS provide/vod 采集站，整理成 Nuvio Plugin 仓库结构：每站一个 provider，可在 Nuvio 内独立启用或禁用。

目录结构

nuvio-providers/ ├── manifest.json # provider 注册表（Nuvio 拉取仓库时读取） ├── providers/ │ ├── ikun.js │ ├── dytt.js │ ├── ... # 共 21 个站点 JS └── _template.js # 通用模板，新增站点时复制替换三个常量

manifest 字段说明

每个 provider 条目：

字段含义id站点唯一标识，与原接口 id 一致nameNuvio 内显示名称，保留原 emojidescription站点备注versionprovider 版本supportedTypesmovie / tvfilename对应 JS 文件相对路径enabled默认启用状态contentLanguage内容语言formats支持的播放格式

provider JS 工作方式

导出 getStreams(tmdbId, mediaType, season, episode, extraTitle)。

先把 ID 解析成可搜索片名，再请求采集站 videolist；取第一条结果后读取详情里的 vod_play_url，解析 标题$地址#... 格式的剧集线路。

返回：{ name, title, url, quality, headers }。

TMDB ID → 片名解析流程

通用 JS 内按下面顺序处理标识符：

额外标题优先：如果调用方在第 5 个参数传入标题，直接用标题搜索，不再请求 TMDB。

IMDb ID（tt...）：先请求 /find/{imdbId}?external_source=imdb_id，映射出 TMDB ID 和类型，再取详情标题。

纯数字 TMDB ID：按 mediaType 请求 /movie/{id} 或 /tv/{id}，取标题和首播/上映年份，搜索关键词拼成 标题 年份。

解析失败回退：TMDB 请求失败或没有令牌时，回退用原始 ID 字符串作为关键词，不阻断 provider 执行。

TMDB 令牌配置

每个站点 JS 顶部有：

var TMDB_ACCESS_TOKEN = "";

填入 TMDB v4 Read Access Token（Bearer Token）后，provider 才会请求 TMDB 元数据。

令牌留空时，TMDB 查询会被跳过；provider 仍可工作，但只能直接用 ID 关键词搜索，匹配率会下降。

语言默认 zh-CN，可在 TMDB_LANGUAGE 修改。

接入步骤（侧载版 Nuvio）

把整个 nuvio-providers 目录上传到公开静态地址（GitHub 仓库 Raw、Gitee、或任意可直连静态托管）。

在 Nuvio 进入 Settings → Plugins，选择 Add Repository。

粘贴 manifest.json 的 Raw URL，例如：

https://raw.githubusercontent.com/<你的账号>/<仓库名>/main/manifest.json

刷新后在 provider 列表里逐个启用需要的站点。

已知限制与后续要补的点

TMDB 令牌缺失时：未填 Access Token 不会报错，但 ID→片名映射会跳过；需要在真机验证前先把令牌填进 21 个 JS（或后续改成仓库级共享配置）。

详情二次请求：搜索结果的 list 条目通常已经带 vod_play_url；模板里保留了二次取详情的兜底，若站点搜索结果缺播放地址，可按 vod_id 再请求一次。

线路/清晰度选择：当前默认取第一条可用线路；多线路站点如需列出全部线路，可把 parsePlayUrls 的全部结果都返回。

反爬与 Referer：JS 内已带移动端 UA 和 Referer；个别站点若校验 Cookie 或加密播放地址，需要单独补对应解析逻辑。

商店版限制：应用商店版 Nuvio 不支持原生 Plugin；只能改用 Addon（Stremio 协议中转）路线。

原始站点与优先级对照

priority: 1：ikun、dytt、maoyan、liangzi、360zy、feifan、baofeng、xinlang、subo、uku、hongniu、ryzy、hhzy

priority: 5：iqiyi、jisu、modu、zuida、wujin、guangsu、modudm

priority: 10：jinying

优先级当前只体现在原始订阅里；Nuvio provider 排序以仓库 manifest 顺序为准。

# Nuvio-json
Nuvio国内可用插件
