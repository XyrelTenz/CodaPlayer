use std::net::IpAddr;

use axum::body::Body;
use axum::extract::{Query, State};
use axum::http::{HeaderMap, HeaderValue, StatusCode, header};
use axum::response::{IntoResponse, Response};
use serde::Deserialize;
use url::Url;

use crate::AppState;

#[derive(Deserialize)]
pub struct ProxyQuery {
    pub url: String,
}

fn is_disallowed_ip(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(v4) => {
            v4.is_loopback()
                || v4.is_private()
                || v4.is_link_local()
                || v4.is_broadcast()
                || v4.is_unspecified()
        }
        IpAddr::V6(v6) => v6.is_loopback() || v6.is_unspecified(),
    }
}

fn validate_remote_url(raw: &str) -> Result<Url, (StatusCode, &'static str)> {
    let parsed = Url::parse(raw).map_err(|_| (StatusCode::BAD_REQUEST, "Invalid URL"))?;
    match parsed.scheme() {
        "http" | "https" => {}
        _ => return Err((StatusCode::BAD_REQUEST, "Unsupported URL scheme")),
    }
    let host = parsed
        .host_str()
        .ok_or((StatusCode::BAD_REQUEST, "Missing URL host"))?;
    if host.eq_ignore_ascii_case("localhost") || host.ends_with(".local") {
        return Err((StatusCode::FORBIDDEN, "Blocked local host"));
    }
    if let Ok(ip) = host.parse::<IpAddr>()
        && is_disallowed_ip(ip)
    {
        return Err((StatusCode::FORBIDDEN, "Blocked private IP"));
    }
    Ok(parsed)
}

pub async fn proxy_stream(
    State(state): State<AppState>,
    Query(q): Query<ProxyQuery>,
    req_headers: HeaderMap,
) -> Response {
    let url = match validate_remote_url(&q.url) {
        Ok(u) => u,
        Err((status, msg)) => return (status, msg).into_response(),
    };

    let mut req = state.http.get(url);
    if let Some(range) = req_headers.get(header::RANGE) {
        req = req.header(header::RANGE, range);
    }

    let upstream = match req.send().await {
        Ok(r) => r,
        Err(_) => return (StatusCode::BAD_GATEWAY, "Upstream stream failed").into_response(),
    };

    let status = StatusCode::from_u16(upstream.status().as_u16()).unwrap_or(StatusCode::OK);
    let mut headers = HeaderMap::new();
    for key in [
        header::CONTENT_TYPE,
        header::CONTENT_LENGTH,
        header::CONTENT_RANGE,
        header::ACCEPT_RANGES,
    ] {
        if let Some(val) = upstream.headers().get(&key) {
            headers.insert(key, val.clone());
        }
    }
    headers
        .entry(header::ACCEPT_RANGES)
        .or_insert_with(|| HeaderValue::from_static("bytes"));

    let stream = upstream.bytes_stream();
    let body = Body::from_stream(stream);
    (status, headers, body).into_response()
}
