import { Text, View, type JSX } from "nsh";
import {
  activeSearchFilter,
  addSearchHistory,
  isMobile,
  openPage,
  performOnlineSearch,
  playStreamTrack,
  playTrack,
  preloadOnHover,
  searchError,
  searchKind,
  searchLoading,
  searchQuery,
  searchResults,
  showSearchKind,
  tracks,
} from "../../core/state";
import type { MediaItem, SearchKind } from "../../core/types/media";
import type { Track } from "../../core/types/music";
import { Glide } from "../../shared/components/Glide";
import { Icon } from "../../shared/components/Icons";
import { MediaArtSource } from "../../shared/components/MediaArt";
import { MediaRow } from "../../shared/components/MediaRow";
import { SectionTitle, Shelf, TrackLength, TrackRow } from "../../shared/components/Page";
import { GLASS, glassPane } from "../../shared/glass";

const KINDS: Array<{ id: SearchKind; label: string }> = [
  { id: "all", label: "All" },
  { id: "songs", label: "Songs" },
  { id: "videos", label: "Videos" },
  { id: "albums", label: "Albums" },
  { id: "artists", label: "Artists" },
  { id: "playlists", label: "Playlists" },
];

/** How much of each kind shows while all of them do. */
const FIRST_FEW = 5;

const remember = () => addSearchHistory(searchQuery() || activeSearchFilter() || "");
const few = <T,>(list: T[]) => (searchKind() === "all" ? list.slice(0, FIRST_FEW) : list);

function KindFilter() {
  const bar = () => (
    <View style={[glassPane(20), { overflow: "hidden", alignSelf: "flex-start", maxWidth: isMobile() ? undefined : "100%" }]}>
      <Glide
        items={KINDS}
        value={searchKind()}
        onChange={showSearchKind}
        radius={15}
        testID={(kind) => `search-kind-${kind.id}`}
        label={(kind) => `Show ${kind.label.toLowerCase()}`}
        style={{ flexDirection: "row", flexWrap: isMobile() ? "nowrap" : "wrap", padding: 4, gap: 2 }}
        itemStyle={{
          height: 32,
          paddingHorizontal: 14,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {(kind, marked) => (
          <Text
            style={{
              color: marked ? GLASS.ink : GLASS.text,
              fontSize: 13,
              lineHeight: 18,
              fontWeight: "600",
            }}
          >
            {kind.label}
          </Text>
        )}
      </Glide>
    </View>
  );
  return (
    <If when={isMobile()} else={bar()}>
      <Shelf>{bar()}</Shelf>
    </If>
  );
}

function TopResult(props: { item: MediaItem }) {
  const from = () => `top/${props.item.id}`;
  return (
    <View
      testID="search-top"
      role="button"
      accessibilityLabel={`Open ${props.item.title}, ${props.item.label}`}
      onPress={() => {
        remember();
        openPage(props.item, from());
      }}
      style={[
        glassPane(30),
        {
          padding: 20,
          flexDirection: "row",
          alignItems: "center",
          gap: 20,
          cursor: "pointer",
          transitionProperty: "background-color, transform",
          transitionDuration: "140ms",
        },
      ]}
      hoverStyle={{ backgroundColor: GLASS.fillHover }}
      activeStyle={{ scale: 0.98 }}
    >
      <MediaArtSource item={props.item} size={108} from={from()} />
      <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
        <Text
          style={{
            color: GLASS.text,
            fontSize: 25,
            lineHeight: 31,
            fontWeight: "700",
            letterSpacing: -0.6,
            numberOfLines: 2,
          }}
        >
          {props.item.title}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>
          <View
            style={{
              height: 22,
              paddingHorizontal: 9,
              borderRadius: 11,
              flexShrink: 0,
              backgroundColor: "rgba(255, 255, 255, 0.14)",
              justifyContent: "center",
            }}
          >
            <Text style={{ color: GLASS.text, fontSize: 11.5, lineHeight: 16, fontWeight: "700" }}>
              {props.item.label}
            </Text>
          </View>
          <Text
            style={{
              flexShrink: 1,
              color: GLASS.textQuiet,
              fontSize: 14,
              lineHeight: 19,
              numberOfLines: 1,
            }}
          >
            {props.item.subtitle}
          </Text>
        </View>
      </View>
    </View>
  );
}

/** One kind of result, with the way to more of it while all kinds show. */
function Section(props: { kind: SearchKind; title: string; total: number; children: JSX.Element }) {
  const hasMore = () => searchKind() === "all";
  return (
    <If when={props.total > 0}>
      <View testID={`search-${props.kind}`} style={{ gap: 6 }}>
        <SectionTitle
          title={props.title}
          action={
            <If when={hasMore()}>
              <View
                testID={`search-more-${props.kind}`}
                role="button"
                accessibilityLabel={`See all ${props.kind}`}
                onPress={() => showSearchKind(props.kind)}
                style={{
                  height: 32,
                  paddingLeft: 12,
                  paddingRight: 8,
                  borderRadius: 16,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 4,
                  cursor: "pointer",
                  transitionProperty: "background-color, transform",
                  transitionDuration: "140ms",
                }}
                hoverStyle={{ backgroundColor: GLASS.fillHover }}
                activeStyle={{ scale: 0.97 }}
              >
                <Text style={{ color: GLASS.icon, fontSize: 12.5, lineHeight: 17, fontWeight: "600" }}>
                  See all
                </Text>
                <Icon name="chevron-right" size={13} color={GLASS.icon} />
              </View>
            </If>
          }
        />
        <View style={{ gap: 2 }}>{props.children}</View>
      </View>
    </If>
  );
}

function Songs(props: { list: Track[] }) {
  return (
    <Each of={props.list} key={(track) => track.id}>
      {(track) => (
        <TrackRow
          track={track()}
          subtitle={`${track().artist} · ${track().album}`}
          onMouseEnter={() => preloadOnHover(track())}
          onPress={() => {
            remember();
            playStreamTrack(track());
          }}
          trailing={<TrackLength track={track()} />}
        />
      )}
    </Each>
  );
}

function Items(props: { list: MediaItem[]; place: string }) {
  return (
    <Each of={props.list} key={(item) => item.id}>
      {(item) => <MediaRow item={item()} place={props.place} onOpen={remember} />}
    </Each>
  );
}

export function SearchResults() {
  const found = () => searchResults();
  const songs = () => found()?.songs ?? [];

  const owned = () => {
    if (searchKind() !== "all" && searchKind() !== "songs") return [];
    const q = searchQuery().trim().toLowerCase();
    const tag = activeSearchFilter()?.toLowerCase();
    if (!q && !tag) return [];
    const online = new Set(songs().map((t) => t.id));
    return tracks().filter((t) => {
      if (online.has(t.id)) return false;
      if (q) {
        return [t.title, t.artist, t.album, t.genre].some((text) => text.toLowerCase().includes(q));
      }
      return (
        t.genre.toLowerCase().includes(tag ?? "") || t.moods.some((m) => m.toLowerCase() === tag)
      );
    });
  };

  const isEmpty = () => {
    const all = found();
    if (owned().length > 0) return false;
    if (!all) return true;
    return [all.songs, all.videos, all.albums, all.artists, all.playlists].every(
      (list) => list.length === 0,
    );
  };

  const ownedSection = () => (
    <If when={owned().length > 0}>
      <View style={{ gap: 6 }}>
        <SectionTitle title="In your library" />
        <View style={{ gap: 2 }}>
          <Each of={few(owned())} key={(track) => track.id}>
            {(track) => (
              <TrackRow
                track={track()}
                subtitle={`${track().artist} · ${track().album}`}
                onMouseEnter={() => preloadOnHover(track())}
                onPress={() => {
                  remember();
                  playTrack(track().id);
                }}
                trailing={<TrackLength track={track()} />}
              />
            )}
          </Each>
        </View>
      </View>
    </If>
  );

  return (
    <View testID="search-results" style={{ gap: 22 }}>
      <KindFilter />

      {/* At hand at once, so that nothing about to be pressed moves when the rest comes */}
      <If when={isMobile()}>{ownedSection()}</If>

      <If when={isEmpty() || searchError()}>
        <Text style={{ color: GLASS.textQuiet, fontSize: 14, lineHeight: 20 }}>
          {searchLoading() ? "Searching…" : (searchError() ?? "Nothing found.")}
        </Text>
      </If>

      <If when={found()?.corrected}>
        {(corrected) => (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>
            <Text style={{ color: GLASS.textQuiet, fontSize: 13, lineHeight: 18 }}>
              Showing results for
            </Text>
            <View
              role="button"
              accessibilityLabel={`Search for ${corrected()}`}
              onPress={() => {
                const query = corrected();
                searchQuery.set(query);
                performOnlineSearch(query);
              }}
              style={{
                height: 28,
                paddingHorizontal: 12,
                borderRadius: 14,
                backgroundColor: GLASS.fill,
                justifyContent: "center",
                cursor: "pointer",
                transitionProperty: "background-color, transform",
                transitionDuration: "140ms",
              }}
              hoverStyle={{ backgroundColor: GLASS.fillHover }}
              activeStyle={{ scale: 0.97 }}
            >
              <Text style={{ color: GLASS.text, fontSize: 13, lineHeight: 18, fontWeight: "600" }}>
                {corrected()}
              </Text>
            </View>
          </View>
        )}
      </If>

      <If when={found()?.top}>{(item) => <TopResult item={item()} />}</If>

      <Section kind="songs" title="Songs" total={songs().length}>
        <Songs list={few(songs())} />
      </Section>
      <Section kind="albums" title="Albums" total={found()?.albums.length ?? 0}>
        <Items list={few(found()?.albums ?? [])} place="albums" />
      </Section>
      <Section kind="artists" title="Artists" total={found()?.artists.length ?? 0}>
        <Items list={few(found()?.artists ?? [])} place="artists" />
      </Section>
      <Section kind="videos" title="Videos" total={found()?.videos.length ?? 0}>
        <Songs list={few(found()?.videos ?? [])} />
      </Section>
      <Section kind="playlists" title="Playlists" total={found()?.playlists.length ?? 0}>
        <Items list={few(found()?.playlists ?? [])} place="playlists" />
      </Section>

      <If when={!isMobile()}>{ownedSection()}</If>
    </View>
  );
}
