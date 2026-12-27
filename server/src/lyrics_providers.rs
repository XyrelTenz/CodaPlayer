use std::time::Duration;

use reqwest::Client;
use serde_json::Value;

use crate::models::{LyricLine, LyricWord, LyricsResponse};

const USER_AGENT: &str = "CodaPlayer/1.0";

pub fn norm(s: &str) -> String {
    let mut cleaned = String::with_capacity(s.len());
    let mut depth = 0usize;
    for ch in s.chars() {
        match ch {
            '(' | '[' | '（' | '【' => depth += 1,
            ')' | ']' | '）' | '】' if depth > 0 => depth -= 1,
            _ if depth == 0 && (ch.is_alphanumeric() || ch.is_whitespace()) => {
                for lc in ch.to_lowercase() {
                    cleaned.push(lc);
                }
            }
            _ => {}
        }
    }
    cleaned.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn clean_title(raw: &str) -> String {
    let trimmed = raw.trim();
    for sep in [" (feat.", " [feat.", " - Remastered", " (Remastered"] {
        if let Some(idx) = trimmed.to_lowercase().find(&sep.to_lowercase()) {
            return trimmed[..idx].trim().to_string();
        }
    }
    trimmed.to_string()
}

fn encode(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for b in s.bytes() {
        if b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.' | b'~') {
            out.push(b as char);
        } else {
            out.push_str(&format!("%{b:02X}"));
        }
    }
    out
}

pub async fn fetch_best_lyrics(
    client: &Client,
    title: &str,
    artist: &str,
    duration_sec: f64,
    video_id: Option<&str>,
) -> Option<LyricsResponse> {
    let ct = clean_title(title);
    let ca = artist.split(['·', ',']).next().unwrap_or(artist).trim();
    let dur_i = duration_sec.round() as i64;
    let vid = video_id.filter(|v| v.len() == 11);

    let (youly, lrcred, better, unison, lrclib) = tokio::join!(
        fetch_youlyplus(client, &ct, ca, dur_i, vid),
        fetch_lrcred(client, &ct, ca, dur_i),
        fetch_better_lyrics(client, &ct, ca, dur_i),
        fetch_unison(client, &ct, ca, dur_i, vid),
        fetch_lrclib(client, &ct, ca, duration_sec),
    );

    let pool: Vec<LyricsResponse> = [youly, lrcred, better, unison, lrclib]
        .into_iter()
        .flatten()
        .filter(|r| !r.lines.is_empty())
        .collect();

    pool.iter()
        .find(|r| r.sync == "word")
        .or_else(|| pool.iter().find(|r| r.sync == "line"))
        .or_else(|| pool.first())
        .cloned()
}

async fn fetch_youlyplus(
    client: &Client,
    title: &str,
    artist: &str,
    dur: i64,
    video_id: Option<&str>,
) -> Option<LyricsResponse> {
    for server in [
        "https://lyricsplus.binimum.org",
        "https://lyricsplus.prjktla.my.id",
    ] {
        let mut url = format!(
            "{server}/v2/lyrics/get?title={}&artist={}&duration={dur}",
            encode(title),
            encode(artist)
        );
        if let Some(vid) = video_id {
            url.push_str(&format!("&id={}", encode(vid)));
        }
        let Ok(resp) = client
            .get(&url)
            .header("User-Agent", USER_AGENT)
            .timeout(Duration::from_secs(7))
            .send()
            .await
        else {
            continue;
        };
        if !resp.status().is_success() {
            continue;
        }
        let Ok(json) = resp.json::<Value>().await else {
            continue;
        };
        if let Some(items) = json.get("lyrics").and_then(|v| v.as_array())
            && !items.is_empty()
        {
            let mut lines = Vec::new();
            let mut has_words = false;
            for item in items {
                let start_ms = item.get("time").and_then(|v| v.as_i64()).unwrap_or(0);
                let dur_ms = item.get("duration").and_then(|v| v.as_i64()).unwrap_or(0);
                let time = start_ms as f64 / 1000.0;
                let end = (dur_ms > 0).then(|| (start_ms + dur_ms) as f64 / 1000.0);
                let syllables = item.get("syllabus").and_then(|v| v.as_array());
                let mut words = Vec::new();
                let mut is_backing = false;
                let mut joined = String::new();

                if let Some(syls) = syllables
                    && !syls.is_empty()
                {
                    let api_spaced = syls
                        .iter()
                        .take(syls.len().saturating_sub(1))
                        .any(|s| {
                            s.get("text")
                                .and_then(|t| t.as_str())
                                .is_some_and(|t| t.ends_with(' '))
                        });
                    for (idx, syl) in syls.iter().enumerate() {
                        if syl.get("isBackground").and_then(|v| v.as_bool()) == Some(true) {
                            is_backing = true;
                        }
                        let raw_text = syl.get("text").and_then(|v| v.as_str()).unwrap_or("");
                        let trimmed = raw_text.trim();
                        if trimmed.is_empty() {
                            continue;
                        }
                        let ws = syl.get("time").and_then(|v| v.as_i64()).unwrap_or(start_ms) as f64 / 1000.0;
                        let wd = syl.get("duration").and_then(|v| v.as_i64()).unwrap_or(0) as f64 / 1000.0;
                        let space_after = if api_spaced {
                            raw_text.ends_with(' ')
                        } else {
                            idx + 1 < syls.len()
                        };
                        joined.push_str(trimmed);
                        if space_after {
                            joined.push(' ');
                        }
                        words.push(LyricWord {
                            text: trimmed.to_string(),
                            start: ws,
                            end: if wd > 0.0 { ws + wd } else { ws + 0.25 },
                            space_after,
                        });
                    }
                    if !words.is_empty() {
                        has_words = true;
                    }
                }

                let text = if !joined.trim().is_empty() {
                    joined.trim().to_string()
                } else {
                    item.get("text")
                        .and_then(|v| v.as_str())
                        .unwrap_or("")
                        .trim()
                        .to_string()
                };
                if text.is_empty() {
                    continue;
                }
                lines.push(LyricLine {
                    time,
                    end,
                    text,
                    words,
                    is_backing,
                });
            }
            if !lines.is_empty() {
                let is_word = has_words
                    || json.get("type").and_then(|v| v.as_str()) == Some("Word");
                return Some(LyricsResponse {
                    lines,
                    sync: if is_word { "word" } else { "line" }.to_string(),
                    source: if is_word { "word" } else { "line" }.to_string(),
                });
            }
        }
        if let Some(synced) = json.get("syncedLyrics").and_then(|v| v.as_str()) {
            let lines = parse_lrc(synced);
            if !lines.is_empty() {
                return Some(LyricsResponse {
                    lines,
                    sync: "line".to_string(),
                    source: "line".to_string(),
                });
            }
        }
    }
    None
}

async fn fetch_lrcred(
    client: &Client,
    title: &str,
    artist: &str,
    dur: i64,
) -> Option<LyricsResponse> {
    let q = format!("{title} {artist}");
    let resp = client
        .get(format!("https://lrc.red/search.json?q={}", encode(&q)))
        .header("User-Agent", USER_AGENT)
        .timeout(Duration::from_secs(7))
        .send()
        .await
        .ok()?;
    if !resp.status().is_success() {
        return None;
    }
    let json = resp.json::<Value>().await.ok()?;
    let hits = json.get("hits")?.as_array()?;
    let tt = norm(title);
    let ta = norm(artist);

    let best_isrc = hits
        .iter()
        .filter_map(|h| {
            let isrc = h.get("isrc")?.as_str()?;
            if isrc.is_empty() || !isrc.chars().all(|c| c.is_ascii_alphanumeric()) {
                return None;
            }
            let ht = norm(h.get("title")?.as_str()?);
            let ha = norm(h.get("artist").and_then(|v| v.as_str()).unwrap_or(""));
            let hd = h.get("duration").and_then(|v| v.as_f64()).unwrap_or(0.0).round() as i64;
            if dur > 0 && hd > 0 && (hd - dur).abs() > 10 {
                return None;
            }
            let mut score = 0;
            if ht == tt {
                score += 100;
            } else if ht.contains(&tt) || tt.contains(&ht) {
                score += 55;
            } else {
                return None;
            }
            if ha == ta {
                score += 80;
            } else if ha.contains(&ta) || ta.contains(&ha) {
                score += 45;
            }
            Some((score, isrc.to_string()))
        })
        .max_by_key(|(s, _)| *s)
        .map(|(_, i)| i)?;

    let ttml = client
        .get(format!("https://lrc.red/s/{best_isrc}.ttml"))
        .header("User-Agent", USER_AGENT)
        .timeout(Duration::from_secs(7))
        .send()
        .await
        .ok()?
        .error_for_status()
        .ok()?
        .text()
        .await
        .ok()?;
    parse_ttml(&ttml, "word")
}

async fn fetch_better_lyrics(
    client: &Client,
    title: &str,
    artist: &str,
    dur: i64,
) -> Option<LyricsResponse> {
    let mut url = format!(
        "https://lyrics-api.boidu.dev/getLyrics?s={}&a={}",
        encode(title),
        encode(artist)
    );
    if dur > 0 {
        url.push_str(&format!("&d={dur}"));
    }
    let resp = client
        .get(&url)
        .header("User-Agent", USER_AGENT)
        .timeout(Duration::from_secs(8))
        .send()
        .await
        .ok()?;
    if !resp.status().is_success() {
        return None;
    }
    let json = resp.json::<Value>().await.ok()?;
    let ttml = json.get("ttml")?.as_str()?;
    parse_ttml(ttml, "word")
}

async fn fetch_unison(
    client: &Client,
    title: &str,
    artist: &str,
    dur: i64,
    video_id: Option<&str>,
) -> Option<LyricsResponse> {
    let url = if let Some(vid) = video_id {
        format!("https://unison.betterlyrics.org/lyrics?v={}", encode(vid))
    } else {
        format!(
            "https://unison.betterlyrics.org/lyrics?song={}&artist={}&duration={dur}",
            encode(title),
            encode(artist)
        )
    };
    let resp = client
        .get(&url)
        .header("User-Agent", USER_AGENT)
        .timeout(Duration::from_secs(7))
        .send()
        .await
        .ok()?;
    if !resp.status().is_success() {
        return None;
    }
    let json = resp.json::<Value>().await.ok()?;
    if json.get("success").and_then(|v| v.as_bool()) != Some(true) {
        return None;
    }
    let data = json.get("data")?;
    if let Some(ttml) = data.get("ttml").and_then(|v| v.as_str())
        && let Some(parsed) = parse_ttml(ttml, "word")
    {
        return Some(parsed);
    }
    if let Some(lrc) = data.get("lrc").and_then(|v| v.as_str()) {
        let lines = parse_lrc(lrc);
        if !lines.is_empty() {
            return Some(LyricsResponse {
                lines,
                sync: "line".to_string(),
                source: "line".to_string(),
            });
        }
    }
    None
}

async fn fetch_lrclib(
    client: &Client,
    title: &str,
    artist: &str,
    dur: f64,
) -> Option<LyricsResponse> {
    let resp = client
        .get("https://lrclib.net/api/search")
        .header("User-Agent", USER_AGENT)
        .query(&[("track_name", title), ("artist_name", artist)])
        .timeout(Duration::from_secs(7))
        .send()
        .await
        .ok()?;
    if !resp.status().is_success() {
        return None;
    }
    let list = resp.json::<Vec<Value>>().await.ok()?;
    let tt = norm(title);
    let ta = norm(artist);
    let mut best: Option<(i32, LyricsResponse)> = None;

    for dto in list {
        let synced = dto.get("syncedLyrics").and_then(|v| v.as_str());
        let plain = dto.get("plainLyrics").and_then(|v| v.as_str());
        let extracted = if let Some(s) = synced {
            let l = parse_lrc(s);
            (!l.is_empty()).then(|| LyricsResponse {
                lines: l,
                sync: "line".to_string(),
                source: "line".to_string(),
            })
        } else if let Some(p) = plain {
            let l: Vec<LyricLine> = p
                .lines()
                .map(str::trim)
                .filter(|x| !x.is_empty())
                .map(|text| LyricLine {
                    time: -1.0,
                    end: None,
                    text: text.to_string(),
                    words: Vec::new(),
                    is_backing: false,
                })
                .collect();
            (!l.is_empty()).then(|| LyricsResponse {
                lines: l,
                sync: "plain".to_string(),
                source: "plain".to_string(),
            })
        } else {
            None
        };
        let Some(res) = extracted else { continue };

        let ct = norm(dto.get("trackName").and_then(|v| v.as_str()).unwrap_or(""));
        let ca = norm(dto.get("artistName").and_then(|v| v.as_str()).unwrap_or(""));
        let mut score = 0;
        if ct == tt {
            score += 120;
        } else if !ct.is_empty() && (ct.contains(&tt) || tt.contains(&ct)) {
            score += 60;
        } else {
            continue;
        }
        if ca == ta {
            score += 90;
        } else if !ca.is_empty() && (ca.contains(&ta) || ta.contains(&ca)) {
            score += 50;
        }
        if res.sync == "line" {
            score += 120;
        }
        if let Some(d) = dto.get("duration").and_then(|v| v.as_f64()) {
            let diff = (d - dur).abs();
            if diff <= 2.5 {
                score += 60;
            } else if diff <= 6.0 {
                score += 30;
            } else if diff > 20.0 {
                score -= 90;
            }
        }
        if score >= 120 && best.as_ref().is_none_or(|(bs, _)| score > *bs) {
            best = Some((score, res));
        }
    }
    best.map(|(_, r)| r)
}

fn parse_ttml_time(raw: &str) -> Option<f64> {
    let s = raw.trim().trim_end_matches('s');
    let parts: Vec<&str> = s.split(':').collect();
    match parts.as_slice() {
        [sec] => sec.parse::<f64>().ok(),
        [m, sec] => Some(m.parse::<f64>().ok()? * 60.0 + sec.parse::<f64>().ok()?),
        [h, m, sec] => Some(
            h.parse::<f64>().ok()? * 3600.0
                + m.parse::<f64>().ok()? * 60.0
                + sec.parse::<f64>().ok()?,
        ),
        _ => None,
    }
}

fn extract_attr<'a>(tag: &'a str, name: &str) -> Option<&'a str> {
    let needle = format!("{name}=\"");
    let start = tag.find(&needle)? + needle.len();
    let rest = &tag[start..];
    let end = rest.find('"')?;
    Some(&rest[..end])
}

fn decode_xml_entities(s: &str) -> String {
    s.replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&apos;", "'")
        .replace("&#39;", "'")
}

/// Lightweight zero-dependency Apple TTML parser supporting word-level `<span>` timing.
fn parse_ttml(ttml: &str, source: &str) -> Option<LyricsResponse> {
    let mut lines = Vec::new();
    let mut has_word_sync = false;
    let mut cursor = 0;

    while let Some(p_start_rel) = ttml[cursor..].find("<p ") {
        let p_start = cursor + p_start_rel;
        let Some(open_end_rel) = ttml[p_start..].find('>') else {
            break;
        };
        let open_end = p_start + open_end_rel;
        let open_tag = &ttml[p_start..open_end];
        let Some(p_close_rel) = ttml[open_end..].find("</p>") else {
            break;
        };
        let body = &ttml[open_end + 1..open_end + p_close_rel];
        cursor = open_end + p_close_rel + 4;

        let Some(begin) = extract_attr(open_tag, "begin").and_then(parse_ttml_time) else {
            continue;
        };
        let end = extract_attr(open_tag, "end").and_then(parse_ttml_time);

        let mut words = Vec::new();
        let mut sc = 0;
        while let Some(s_rel) = body[sc..].find("<span ") {
            let s_start = sc + s_rel;
            let Some(s_open_end_rel) = body[s_start..].find('>') else {
                break;
            };
            let s_open_end = s_start + s_open_end_rel;
            let s_tag = &body[s_start..s_open_end];
            let Some(s_close_rel) = body[s_open_end..].find("</span>") else {
                break;
            };
            let raw_word = decode_xml_entities(&body[s_open_end + 1..s_open_end + s_close_rel]);
            let after_close = s_open_end + s_close_rel + 7;
            let space_after = body[after_close..].starts_with(' ')
                || body[after_close..].starts_with('\t')
                || raw_word.ends_with(' ');
            sc = after_close;

            let role = extract_attr(s_tag, "ttm:role");
            if matches!(role, Some("x-translation") | Some("x-roman") | Some("x-bg")) {
                continue;
            }
            let text = raw_word.trim();
            if text.is_empty() || text.contains('<') {
                continue;
            }
            if let (Some(wb), Some(we)) = (
                extract_attr(s_tag, "begin").and_then(parse_ttml_time),
                extract_attr(s_tag, "end").and_then(parse_ttml_time),
            ) {
                words.push(LyricWord {
                    text: text.to_string(),
                    start: wb,
                    end: we,
                    space_after,
                });
            }
        }

        let text = if !words.is_empty() {
            has_word_sync = true;
            let mut s = String::new();
            for w in &words {
                s.push_str(&w.text);
                if w.space_after {
                    s.push(' ');
                }
            }
            s.trim().to_string()
        } else {
            let mut plain = String::new();
            let mut in_tag = false;
            for ch in body.chars() {
                match ch {
                    '<' => in_tag = true,
                    '>' if in_tag => in_tag = false,
                    _ if !in_tag => plain.push(ch),
                    _ => {}
                }
            }
            decode_xml_entities(&plain)
                .split_whitespace()
                .collect::<Vec<_>>()
                .join(" ")
        };

        if text.is_empty() {
            continue;
        }
        lines.push(LyricLine {
            time: begin,
            end,
            text,
            words,
            is_backing: false,
        });
    }

    if lines.is_empty() {
        None
    } else {
        Some(LyricsResponse {
            lines,
            sync: if has_word_sync { "word" } else { "line" }.to_string(),
            source: source.to_string(),
        })
    }
}

fn parse_lrc(raw: &str) -> Vec<LyricLine> {
    let mut out = Vec::new();
    for line in raw.lines() {
        let trimmed = line.trim();
        let Some(rest) = trimmed.strip_prefix('[') else {
            continue;
        };
        let Some((stamp, body)) = rest.split_once(']') else {
            continue;
        };
        let Some((min_s, sec_s)) = stamp.split_once(':') else {
            continue;
        };
        let (Ok(min), Ok(sec)) = (min_s.parse::<f64>(), sec_s.parse::<f64>()) else {
            continue;
        };
        let mut clean = String::with_capacity(body.len());
        let mut in_tag = false;
        for ch in body.chars() {
            match ch {
                '<' => in_tag = true,
                '>' if in_tag => in_tag = false,
                _ if !in_tag => clean.push(ch),
                _ => {}
            }
        }
        let text = clean.split_whitespace().collect::<Vec<_>>().join(" ");
        if text.is_empty() {
            continue;
        }
        out.push(LyricLine {
            time: min * 60.0 + sec,
            end: None,
            text,
            words: Vec::new(),
            is_backing: false,
        });
    }
    out.sort_by(|a, b| a.time.partial_cmp(&b.time).unwrap_or(std::cmp::Ordering::Equal));
    out
}
