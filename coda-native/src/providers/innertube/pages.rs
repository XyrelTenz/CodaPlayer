//! Searching for more than songs, and the pages of artists, albums and playlists.

use serde_json::Value;

use super::{InnerTube, WEB_REMIX, parse_duration_text, runs_text};
use crate::models::{MediaItem, MediaPage, SearchResults, Shelf, TrackDto};

const VIDEOS: &str = "EgWKAQIQAWoSEAUQCRADEAoQBBAVEBAQDhAR";
const ALBUMS: &str = "EgWKAQIYAWoSEAUQCRADEAoQBBAVEBAQDhAR";
const ARTISTS: &str = "EgWKAQIgAWoSEAUQCRADEAoQBBAVEBAQDhAR";
const PLAYLISTS: &str = "EgeKAQQoAEABahIQBRAJEAMQChAEEBUQEBAOEBE%3D";

/// Sharp at the sizes lists show, without holding a poster in memory for each row.
const LIST_ART: u32 = 320;
/// For what is also shown large: pages, and songs once they play.
const LARGE_ART: u32 = 800;

impl InnerTube {
    /// The first results of every kind, or those of one (`videos`, `albums`, `artists`,
    /// `playlists`).
    pub async fn search_all(&self, query: &str, kind: Option<&str>) -> Option<SearchResults> {
        let mut body = serde_json::json!({ "query": query });
        match kind {
            Some("videos") => body["params"] = VIDEOS.into(),
            Some("albums") => body["params"] = ALBUMS.into(),
            Some("artists") => body["params"] = ARTISTS.into(),
            Some("playlists") => body["params"] = PLAYLISTS.into(),
            _ => {}
        }
        let visitor = self.ensure_visitor_data().await;
        let resp = self
            .post_inner("search", &WEB_REMIX, body, visitor.as_deref())
            .await
            .ok()?;
        parse_results(&resp)
    }

    pub async fn page(&self, id: &str) -> Option<MediaPage> {
        let visitor = self.ensure_visitor_data().await;
        let body = serde_json::json!({ "browseId": id });
        let resp = self
            .post_inner("browse", &WEB_REMIX, body, visitor.as_deref())
            .await
            .ok()?;
        if id.starts_with("UC") {
            parse_artist(&resp, id)
        } else {
            parse_collection(&resp, id)
        }
    }
}

fn array<'a>(value: &'a Value, path: &str) -> &'a [Value] {
    value
        .pointer(path)
        .and_then(Value::as_array)
        .map_or(&[], Vec::as_slice)
}

fn text(value: &Value, path: &str) -> String {
    value
        .pointer(path)
        .map(runs_text)
        .unwrap_or_default()
        .trim()
        .to_string()
}

fn string(value: &Value, path: &str) -> Option<String> {
    value.pointer(path)?.as_str().map(str::to_string)
}

fn segments(line: &str) -> Vec<String> {
    line.split('•')
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .collect()
}

/// The largest picture in `value`, asked for at `size` pixels where its server scales them.
fn picture(value: &Value, size: u32) -> Option<String> {
    let list = [
        "/musicThumbnailRenderer/thumbnail/thumbnails",
        "/croppedSquareThumbnailRenderer/thumbnail/thumbnails",
    ]
    .iter()
    .map(|path| array(value, path))
    .find(|list| !list.is_empty())?;
    let url = list.last()?.get("url")?.as_str()?;
    let scales = url.contains("googleusercontent.com") || url.contains("yt3.ggpht.com");
    Some(match url.rsplit_once('=') {
        Some((base, _)) if scales => format!("{base}=w{size}-h{size}-l90-rj"),
        _ => url.to_string(),
    })
}

fn page_kind(endpoint: &Value) -> Option<&'static str> {
    let kind = endpoint
        .pointer("/browseEndpoint/browseEndpointContextSupportedConfigs/browseEndpointContextMusicConfig/pageType")?
        .as_str()?;
    match kind {
        "MUSIC_PAGE_TYPE_ARTIST" => Some("artist"),
        "MUSIC_PAGE_TYPE_ALBUM" => Some("album"),
        "MUSIC_PAGE_TYPE_PLAYLIST" => Some("playlist"),
        _ => None,
    }
}

/// `line` is what stands under the title: "Album • Chase Atlantic • 2017".
fn media_item(
    endpoint: &Value,
    title: String,
    line: &str,
    art: Option<String>,
) -> Option<MediaItem> {
    let kind = page_kind(endpoint)?;
    let id = string(endpoint, "/browseEndpoint/browseId")?;
    let mut parts = segments(line);
    let named = parts.first().is_some_and(|first| {
        matches!(
            first.as_str(),
            "Album" | "EP" | "Single" | "Artist" | "Playlist"
        )
    });
    let label = if named {
        parts.remove(0)
    } else {
        match kind {
            "artist" => "Artist",
            "playlist" => "Playlist",
            _ => "Album",
        }
        .to_string()
    };
    Some(MediaItem {
        kind: kind.to_string(),
        id,
        title,
        label,
        subtitle: parts.join(" · "),
        artwork_url: art,
    })
}

fn column(row: &Value, index: usize) -> String {
    text(
        row,
        &format!("/flexColumns/{index}/musicResponsiveListItemFlexColumnRenderer/text"),
    )
}

fn is_explicit(row: &Value) -> bool {
    array(row, "/badges").iter().any(|badge| {
        badge
            .pointer("/musicInlineBadgeRenderer/icon/iconType")
            .and_then(Value::as_str)
            == Some("MUSIC_EXPLICIT_BADGE")
    })
}

fn row_item(row: &Value) -> Option<MediaItem> {
    media_item(
        row.get("navigationEndpoint")?,
        column(row, 0),
        &column(row, 1),
        row.get("thumbnail").and_then(|t| picture(t, LIST_ART)),
    )
}

fn card_item(card: &Value) -> Option<MediaItem> {
    media_item(
        card.get("navigationEndpoint")?,
        text(card, "/title"),
        &text(card, "/subtitle"),
        card.get("thumbnailRenderer")
            .and_then(|t| picture(t, LIST_ART)),
    )
}

fn track(video_id: String, title: String) -> TrackDto {
    TrackDto {
        id: format!("yt-{video_id}"),
        source: "youtube".to_string(),
        source_id: Some(video_id),
        title,
        artist: "Unknown Artist".to_string(),
        album: "Single".to_string(),
        duration: 0.0,
        year: None,
        genre: "Music".to_string(),
        moods: vec!["Chill".to_string()],
        plays: 0,
        art_variant: "nightRoad".to_string(),
        accent_colors: ["#a78bfa", "#1e1b4b", "#22183a"].map(str::to_string),
        artwork_url: None,
        audio_url: None,
        stream_resolved: false,
        source_label: "Full".to_string(),
        explicit: false,
    }
}

/// A song or video of a page or a search; `None` for what cannot be played.
pub(super) fn row_track(row: &Value) -> Option<TrackDto> {
    let id = string(row, "/playlistItemData/videoId").or_else(|| {
        string(row, "/overlay/musicItemThumbnailOverlayRenderer/content/musicPlayButtonRenderer/playNavigationEndpoint/watchEndpoint/videoId")
    })?;
    let title = column(row, 0);
    if title.is_empty() || id.len() != 11 {
        return None;
    }
    let mut found = track(id, title);
    found.explicit = is_explicit(row);
    found.artwork_url = row.get("thumbnail").and_then(|t| picture(t, LARGE_ART));
    found.duration = parse_duration_text(&text(
        row,
        "/fixedColumns/0/musicResponsiveListItemFixedColumnRenderer/text",
    ))
    .unwrap_or(0.0);

    let mut rest = Vec::new();
    for part in segments(&column(row, 1)) {
        match parse_duration_text(&part) {
            Some(length) => found.duration = length,
            None if part == "Song" || part == "Video" => {}
            None if part.ends_with(" views") || part.ends_with(" plays") => {
                found.album = "Video".to_string();
            }
            None if part == "Episode" => return None,
            None => rest.push(part),
        }
    }
    let mut rest = rest.into_iter();
    if let Some(artist) = rest.next() {
        found.artist = artist;
    }
    if let Some(album) = rest.next() {
        found.album = album;
    }
    Some(found)
}

fn rows(contents: &[Value]) -> impl Iterator<Item = &Value> {
    contents
        .iter()
        .filter_map(|entry| entry.get("musicResponsiveListItemRenderer"))
}

fn parse_results(resp: &Value) -> Option<SearchResults> {
    let sections = array(
        resp,
        "/contents/tabbedSearchResultsRenderer/tabs/0/tabRenderer/content/sectionListRenderer/contents",
    );
    if sections.is_empty() {
        return None;
    }
    let mut out = SearchResults::default();
    for section in sections {
        if let Some(card) = section.get("musicCardShelfRenderer") {
            out.top = card.get("onTap").and_then(|endpoint| {
                media_item(
                    endpoint,
                    text(card, "/title"),
                    &text(card, "/subtitle"),
                    card.get("thumbnail").and_then(|t| picture(t, LIST_ART)),
                )
            });
        }
        let contents = [
            "/itemSectionRenderer/contents",
            "/musicShelfRenderer/contents",
        ]
        .iter()
        .map(|path| array(section, path))
        .find(|list| !list.is_empty())
        .unwrap_or_default();
        for entry in contents {
            let corrected = text(entry, "/showingResultsForRenderer/correctedQuery");
            if !corrected.is_empty() {
                out.corrected = Some(corrected);
            }
        }
        for row in rows(contents) {
            if let Some(item) = row_item(row) {
                match item.kind.as_str() {
                    "artist" => out.artists.push(item),
                    "album" => out.albums.push(item),
                    _ => out.playlists.push(item),
                }
            } else if let Some(found) = row_track(row) {
                // Songs come with their lengths from the songs' own search
                if !column(row, 1).starts_with("Song") {
                    out.videos.push(found);
                }
            }
        }
    }
    Some(out)
}

fn shelves<'a>(sections: impl Iterator<Item = &'a Value>) -> Vec<Shelf> {
    sections
        .filter_map(|section| section.get("musicCarouselShelfRenderer"))
        .filter_map(|shelf| {
            let items: Vec<_> = array(shelf, "/contents")
                .iter()
                .filter_map(|entry| card_item(entry.get("musicTwoRowItemRenderer")?))
                .collect();
            let title = text(shelf, "/header/musicCarouselShelfBasicHeaderRenderer/title");
            // Picked for a signed-in listener, which nobody is here
            let is_for_someone = title == "Releases for you";
            (!items.is_empty() && !is_for_someone).then_some(Shelf { title, items })
        })
        .collect()
}

fn parse_artist(resp: &Value, id: &str) -> Option<MediaPage> {
    let header = resp
        .pointer("/header/musicImmersiveHeaderRenderer")
        .or_else(|| resp.pointer("/header/musicVisualHeaderRenderer"))?;
    let sections = array(
        resp,
        "/contents/singleColumnBrowseResultsRenderer/tabs/0/tabRenderer/content/sectionListRenderer/contents",
    );
    let title = text(header, "/title");
    let subscribers = text(
        header,
        "/subscriptionButton/subscribeButtonRenderer/subscriberCountText",
    );
    let mut facts = Vec::new();
    if !subscribers.is_empty() {
        facts.push(format!("{subscribers} subscribers"));
    }
    let audience = text(header, "/monthlyListenerCount");
    if !audience.is_empty() {
        facts.push(audience);
    }

    let mut tracks: Vec<_> = sections
        .iter()
        .filter(|section| section.get("musicShelfRenderer").is_some())
        .flat_map(|section| rows(array(section, "/musicShelfRenderer/contents")))
        .filter_map(|row| {
            let mut found = row_track(row)?;
            let album = column(row, 3);
            if !album.is_empty() {
                found.album = album;
            }
            Some(found)
        })
        .collect();
    for found in &mut tracks {
        if found.artist == "Unknown Artist" {
            found.artist = title.clone();
        }
    }

    let banner = array(
        header,
        "/thumbnail/musicThumbnailRenderer/thumbnail/thumbnails",
    )
    .iter()
    .filter_map(|t| Some((t.get("width")?.as_u64()?, t.get("url")?.as_str()?)))
    .filter(|(width, _)| *width <= 1920)
    .max_by_key(|(width, _)| *width)
    .map(|(_, url)| url.to_string());
    Some(MediaPage {
        kind: "artist".to_string(),
        id: id.to_string(),
        title,
        label: "Artist".to_string(),
        subtitle: facts.join(" · "),
        description: Some(text(header, "/description")).filter(|d| !d.is_empty()),
        artwork_url: None,
        banner_url: banner,
        artist: None,
        tracks,
        shelves: shelves(sections.iter()),
    })
}

fn parse_collection(resp: &Value, id: &str) -> Option<MediaPage> {
    let columns = resp.pointer("/contents/twoColumnBrowseResultsRenderer")?;
    let header = array(
        columns,
        "/tabs/0/tabRenderer/content/sectionListRenderer/contents",
    )
    .iter()
    .find_map(|section| section.get("musicResponsiveHeaderRenderer"))?;
    let sections = array(columns, "/secondaryContents/sectionListRenderer/contents");
    let is_album = id.starts_with("MPRE");
    let title = text(header, "/title");
    let art = header.get("thumbnail").and_then(|t| picture(t, LARGE_ART));

    let artist_name = text(header, "/straplineTextOne");
    let artist = array(header, "/straplineTextOne/runs")
        .iter()
        .find_map(|run| {
            media_item(
                run.get("navigationEndpoint")?,
                run.get("text")?.as_str()?.to_string(),
                "",
                header
                    .get("straplineThumbnail")
                    .and_then(|t| picture(t, LIST_ART)),
            )
        });

    let tracks = sections
        .iter()
        .flat_map(|section| {
            let songs = array(section, "/musicShelfRenderer/contents");
            let songs = if songs.is_empty() {
                array(section, "/musicPlaylistShelfRenderer/contents")
            } else {
                songs
            };
            rows(songs)
        })
        .filter_map(|row| {
            let mut found = row_track(row)?;
            if is_album {
                if found.artist == "Unknown Artist" && !artist_name.is_empty() {
                    found.artist = artist_name.clone();
                }
                found.album = title.clone();
                found.artwork_url = found.artwork_url.or_else(|| art.clone());
            }
            Some(found)
        })
        .collect();

    let mut facts = segments(&text(header, "/subtitle"));
    let label = if facts.is_empty() {
        String::new()
    } else {
        facts.remove(0)
    };
    facts.extend(segments(&text(header, "/secondSubtitle")));
    Some(MediaPage {
        kind: if is_album { "album" } else { "playlist" }.to_string(),
        id: id.to_string(),
        title,
        label,
        subtitle: facts.join(" · "),
        description: Some(text(
            header,
            "/description/musicDescriptionShelfRenderer/description",
        ))
        .filter(|d| !d.is_empty()),
        artwork_url: art,
        banner_url: None,
        artist,
        tracks,
        shelves: shelves(sections.iter()),
    })
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    fn runs(text: &str) -> Value {
        json!({ "runs": [{ "text": text }] })
    }

    fn row(columns: &[&str]) -> Value {
        let flex: Vec<_> = columns
            .iter()
            .map(|c| json!({ "musicResponsiveListItemFlexColumnRenderer": { "text": runs(c) } }))
            .collect();
        json!({ "flexColumns": flex })
    }

    fn opens(kind: &str, id: &str) -> Value {
        json!({ "browseEndpoint": {
            "browseId": id,
            "browseEndpointContextSupportedConfigs": {
                "browseEndpointContextMusicConfig": { "pageType": kind }
            }
        }})
    }

    #[test]
    fn results_go_to_their_kinds() {
        let mut album = row(&["Paradise - EP", "EP • Chase Atlantic • 2016"]);
        album["navigationEndpoint"] = opens("MUSIC_PAGE_TYPE_ALBUM", "MPREb_1");
        let mut profile = row(&["Dest", "Profile • @dest"]);
        profile["navigationEndpoint"] = opens("MUSIC_PAGE_TYPE_USER_CHANNEL", "UC1");
        let mut video = row(&["Swim", "Video • Chase Atlantic • 4M views"]);
        video["playlistItemData"] = json!({ "videoId": "abcdefghijk" });
        let contents: Vec<_> = [album, profile, video]
            .into_iter()
            .map(|r| json!({ "musicResponsiveListItemRenderer": r }))
            .collect();
        let resp = json!({ "contents": { "tabbedSearchResultsRenderer": { "tabs": [{
            "tabRenderer": { "content": { "sectionListRenderer": { "contents": [
                { "itemSectionRenderer": { "contents": [
                    { "showingResultsForRenderer": { "correctedQuery": runs("chase atlantic") } }
                ]}},
                { "itemSectionRenderer": { "contents": contents } }
            ]}}}
        }]}}});

        let found = parse_results(&resp).unwrap();
        assert_eq!(found.corrected.as_deref(), Some("chase atlantic"));
        assert_eq!(found.albums.len(), 1);
        assert_eq!(found.albums[0].label, "EP");
        assert_eq!(found.albums[0].subtitle, "Chase Atlantic · 2016");
        assert!(found.artists.is_empty() && found.playlists.is_empty());
        assert_eq!(found.videos[0].artist, "Chase Atlantic");
        assert_eq!(found.videos[0].album, "Video");
    }

    #[test]
    fn a_row_gives_the_length_and_album_of_a_song() {
        let mut song = row(&["Paradise", "Chase Atlantic • Paradise - EP • 4:17"]);
        song["playlistItemData"] = json!({ "videoId": "abcdefghijk" });
        let found = row_track(&song).unwrap();
        assert_eq!(found.duration, 257.0);
        assert_eq!(found.album, "Paradise - EP");
    }
}
