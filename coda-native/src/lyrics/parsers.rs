use crate::models::{LyricLine, LyricWord, LyricsResponse};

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

pub fn parse_ttml(ttml: &str, source: &str) -> Option<LyricsResponse> {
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

    (!lines.is_empty()).then(|| LyricsResponse {
        lines,
        sync: if has_word_sync { "word" } else { "line" }.to_string(),
        source: source.to_string(),
    })
}

pub fn parse_lrc(raw: &str) -> Vec<LyricLine> {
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
    out.sort_by(|a, b| {
        a.time
            .partial_cmp(&b.time)
            .unwrap_or(std::cmp::Ordering::Equal)
    });
    out
}
