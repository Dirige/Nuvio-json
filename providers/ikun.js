var PROVIDER_ID = "ikun";
var DISPLAY_NAME = "🎬iKun资源";
var BASE_URL = "https://json.255432.xyz/p/ikun?url=https%3A%2F%2Fikunzyapi.com%2Fapi.php%2Fprovide%2Fvod";
var TMDB_API_KEY = "439c478a771f35c05022f9feabcca01c";
var TMDB_LANGUAGE = "zh-CN";
var REQUEST_TIMEOUT = 8000;

function buildUrl(path, params) {
  var sep = BASE_URL.indexOf("?") >= 0 ? "&" : "?";
  var url = BASE_URL + sep + path;
  if (params) {
    Object.keys(params).forEach(function (key) {
      var value = params[key];
      if (value === null || value === undefined || value === "") return;
      url += "&" + encodeURIComponent(key) + "=" + encodeURIComponent(value);
    });
  }
  return url;
}

function parseJson(response) {
  return response.json ? response.json() : Promise.reject(new Error("JSON parse unavailable"));
}

function withTimeout(promise, ms) {
  return Promise.race([promise, new Promise(function (_, reject) {
    setTimeout(function () { reject(new Error("request timeout")); }, ms || REQUEST_TIMEOUT);
  })]);
}

function sourceOrigin() {
  var source = "";
  var query = BASE_URL.indexOf("?") >= 0 ? BASE_URL.slice(BASE_URL.indexOf("?") + 1) : "";
  query.split("&").forEach(function (pair) {
    var kv = pair.split("=");
    if (kv[0] === "url") source = decodeURIComponent(kv.slice(1).join("="));
  });
  var match = source.match(/^https?:\/\/[^/]+/i);
  return match ? match[0] : BASE_URL;
}

function tmdbHeaders() {
  return { Accept: "application/json", "User-Agent": "Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36" };
}

function tmdbRequest(path, query) {
  var url = "https://api.themoviedb.org/3/" + path + "?api_key=" + encodeURIComponent(TMDB_API_KEY) + "&language=" + encodeURIComponent(TMDB_LANGUAGE);
  if (query) url += "&" + query;
  return withTimeout(fetch(url, { headers: tmdbHeaders() }).then(parseJson));
}

function isImdbId(id) { return typeof id === "string" && /^tt\d+$/i.test(id); }
function isNumericId(id) { return typeof id === "number" || /^\d+$/.test(String(id || "")); }

function resolveImdbToTmdb(imdbId) {
  if (!TMDB_API_KEY) return Promise.resolve(null);
  return tmdbRequest("find/" + encodeURIComponent(imdbId), "external_source=imdb_id").then(function (data) {
    if (!data) return null;
    if (data.movie_results && data.movie_results.length) return { tmdbId: data.movie_results[0].id, mediaType: "movie" };
    if (data.tv_results && data.tv_results.length) return { tmdbId: data.tv_results[0].id, mediaType: "tv" };
    return null;
  }).catch(function () { return null; });
}

function fetchTmdbTitle(tmdbId, mediaType) {
  if (!TMDB_API_KEY || !isNumericId(tmdbId)) return Promise.resolve(null);
  var typePath = mediaType === "tv" ? "tv" : "movie";
  return tmdbRequest(typePath + "/" + encodeURIComponent(tmdbId)).then(function (data) {
    if (!data || !data.id) return null;
    var title = data.title || data.name || "";
    var rawDate = data.release_date || data.first_air_date || "";
    var year = rawDate ? String(rawDate).slice(0, 4) : "";
    var altTitle = String(data.original_name || data.original_title || "");
    return { title: title, altTitle: altTitle, year: year, keyword: title };
  }).catch(function () { return null; });
}

function resolveSearchKeyword(identifier, mediaType, extraTitle) {
  var fallback = { keyword: String(identifier || ""), title: "", altTitle: "", year: "" };
  if (extraTitle) return Promise.resolve({ keyword: String(extraTitle), title: String(extraTitle), altTitle: "", year: "" });
  if (!identifier) return Promise.resolve(fallback);
  if (isImdbId(identifier)) return resolveImdbToTmdb(identifier).then(function (resolved) {
    if (!resolved) return fallback;
    return fetchTmdbTitle(resolved.tmdbId, resolved.mediaType || mediaType).then(function (meta) { return meta || fallback; });
  });
  if (isNumericId(identifier)) return fetchTmdbTitle(identifier, mediaType).then(function (meta) { return meta || fallback; });
  return Promise.resolve(fallback);
}

function normalizeText(text) {
  return String(text || "").toLowerCase().replace(/[\s\-_:：,，.。!！?？()（）\[\]【】'’"·\/\\]/g, "");
}

function levenshtein(a, b) {
  var m = a.length, n = b.length, d = [], i, j;
  for (i = 0; i <= m; i++) d[i] = [i];
  for (j = 0; j <= n; j++) d[0][j] = j;
  for (i = 1; i <= m; i++) {
    for (j = 1; j <= n; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return d[m][n];
}

function similarity(a, b) {
  if (!a || !b) return 0;
  var max = Math.max(a.length, b.length);
  if (max === 0) return 0;
  return 1 - levenshtein(a, b) / max;
}

function itemCandidateNames(item) {
  var raw = [item.vod_name, item.vod_plot_name, item.vod_sub];
  var names = [];
  raw.forEach(function (v) {
    if (!v) return;
    String(v).split(/[,，/\/]/).forEach(function (piece) {
      var n = normalizeText(piece);
      if (n && names.indexOf(n) < 0) names.push(n);
    });
  });
  return names;
}

function candidateScore(names, target, targetAlt) {
  var best = 0;
  names.forEach(function (name) {
    var s = similarity(name, target);
    if (name === target) s += 0.5;
    else if (name.indexOf(target) >= 0 || target.indexOf(name) >= 0) s += 0.2;
    if (targetAlt) {
      var alt = normalizeText(targetAlt);
      if (alt) {
        var sa = similarity(name, alt);
        if (name === alt) sa += 0.5;
        else if (name.indexOf(alt) >= 0 || alt.indexOf(name) >= 0) sa += 0.2;
        s = Math.max(s, sa);
      }
    }
    if (s > best) best = s;
  });
  return best;
}

function yearMatches(item, meta) {
  if (!meta.year) return false;
  var itemYear = String(item.vod_year || "").slice(0, 4);
  return !!itemYear && itemYear === String(meta.year);
}

function typeMatches(item, mediaType) {
  var typeName = String(item.type_name || item.vod_class || "");
  if (mediaType === "tv") return /剧|动漫|动画|综艺|纪录片/.test(typeName);
  return !/剧|动漫|动画|综艺|纪录片/.test(typeName);
}

function scoreVodItem(item, meta, mediaType) {
  var target = normalizeText(meta.title || meta.keyword);
  if (!target) return 0;
  var names = itemCandidateNames(item);
  if (!names.length) return 0;
  var score = candidateScore(names, target, meta.altTitle);

  var itemYear = String(item.vod_year || "").slice(0, 4);
  if (meta.year && itemYear === String(meta.year)) score += 0.15;
  else if (meta.year && itemYear && itemYear !== String(meta.year)) score -= 0.1;

  if (typeMatches(item, mediaType)) score += 0.1;
  return score;
}

function selectBestVod(list, meta, mediaType) {
  var best = null, bestScore = 0;
  list.forEach(function (item) {
    var score = scoreVodItem(item, meta, mediaType);
    if (score > bestScore) { bestScore = score; best = item; }
  });
  return bestScore >= 0.5 ? best : null;
}

function parsePlayUrls(playInfo) {
  var streams = [];
  if (!playInfo) return streams;
  var lines = String(playInfo).split("$$");
  lines.forEach(function (line, lineIndex) {
    var parts = line.split("#");
    parts.forEach(function (item) {
      var pair = item.split("$");
      if (pair.length < 2) return;
      var title = pair[0] || ("线路" + (lineIndex + 1));
      var url = pair[1];
      if (url && /^(https?:)?\/\//i.test(url)) streams.push({ title: title, url: url });
    });
  });
  return streams;
}

function pickEpisode(playStreams, mediaType, season, episode) {
  var isSeries = mediaType === "series" || mediaType === "tv";
  if (!playStreams.length) return null;
  if (isSeries && episode && episode > 1) {
    var target = playStreams[episode - 1];
    if (target) return target;
  }
  return playStreams[0];
}

function searchByKeyword(keyword) {
  return withTimeout(fetch(buildUrl("", { ac: "videolist", wd: keyword, pg: 1 })))
    .then(parseJson)
    .then(function (data) { return (data && data.list) || []; })
    .catch(function () { return []; });
}

function getStreams(tmdbId, mediaType, season, episode, extraTitle) {
  return resolveSearchKeyword(tmdbId, mediaType, extraTitle).then(function (meta) {
    if (!meta.title) return [];
    var keyword = meta.title;
    return searchByKeyword(keyword).then(function (list) {
      var match = selectBestVod(list, meta, mediaType);
      if (!match) return [];
      var vodId = match.vod_id;
      var detailPromise;
      if (match.vod_play_url || match.vod_play_note) {
        detailPromise = Promise.resolve(match);
      } else if (vodId) {
        detailPromise = withTimeout(fetch(buildUrl("", { ac: "videolist", ids: vodId })))
          .then(parseJson)
          .then(function (detailData) {
            var detailList = (detailData && detailData.list) || [];
            return detailList[0] || match;
          })
          .catch(function () { return match; });
      } else {
        detailPromise = Promise.resolve(match);
      }
      return detailPromise.then(function (detail) {
        var playUrls = detail.vod_play_url || detail.vod_play_note || "";
        var playStreams = parsePlayUrls(playUrls);
        var picked = pickEpisode(playStreams, mediaType, season, episode);
        if (!picked) return [];
        var quality = "1080p";
        var url = picked.url;
        if (/\.mp4(\?|$)/i.test(url)) quality = "MP4";
        else if (/\.m3u8(\?|$)/i.test(url)) quality = "HLS";
        return [{
          name: DISPLAY_NAME,
          title: DISPLAY_NAME + " · " + picked.title,
          url: url,
          quality: quality,
          headers: { "User-Agent": "Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36", Referer: sourceOrigin() }
        }];
      });
    });
  });
}

module.exports = { getStreams: getStreams };