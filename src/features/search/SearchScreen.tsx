import { Scroll, Text, View, windowSize } from "nsh";
import { Input } from "nsh/base";
import { GENRE_CARDS, MOOD_CARDS } from "../../core/data/catalog";
import {
  SIDEBAR_INSET,
  activeSearchFilter,
  addSearchHistory,
  onlineResults,
  performOnlineSearch,
  playStreamTrack,
  playTrack,
  preloadOnHover,
  removeSearchHistory,
  scheduleOnlineSearch,
  searchError,
  searchHistory,
  searchLoading,
  searchMode,
  searchQuery,
  showToast,
  sidebarExpanded,
  tracks,
} from "../../core/state";
import type { MoodCard } from "../../core/types/music";
import { formatTime } from "../../core/utils/format";
import { AlbumArt } from "../../shared/components/AlbumArt";
import { Icon } from "../../shared/components/Icons";

function CategoryCard(props: { card: MoodCard; fullWidth: boolean }) {
  const active = () => activeSearchFilter() === props.card.matchTag;
  return (
    <View
      role="button"
      accessibilityLabel={`Filter by ${props.card.label}`}
      onPress={() => {
        if (active()) {
          activeSearchFilter.set(null);
          scheduleOnlineSearch("");
        } else {
          activeSearchFilter.set(props.card.matchTag);
          searchQuery.set("");
          performOnlineSearch(props.card.matchTag);
        }
      }}
      style={{
        width: props.fullWidth ? "100%" : "48.8%",
        height: 68,
        borderRadius: 12,
        paddingHorizontal: 16,
        justifyContent: "flex-start",
        paddingTop: 14,
        position: "relative",
        overflow: "hidden",
        backgroundImage: `linear-gradient(125deg, ${props.card.gradientFrom} 0%, ${props.card.gradientTo} 100%)`,
        borderWidth: active() ? 2 : 0,
        borderColor: "#ffffff",
        cursor: "pointer",
      }}
      hoverStyle={{ opacity: 0.94 }}
      activeStyle={{ scale: 0.98 }}
    >
      <Text style={{ color: "#ffffff", fontSize: 13.5, fontWeight: "700" }}>
        {props.card.label}
      </Text>
      <View
        style={{
          position: "absolute",
          right: 6,
          bottom: 2,
          width: 42,
          height: 42,
          borderRadius: 10,
          backgroundColor: props.card.accentBox,
          pointerEvents: "none",
        }}
      />
    </View>
  );
}

export function SearchScreen() {
  const winW = () => windowSize().width || 1280;
  const isStacked = () => winW() < 860;
  const isSingleColCards = () => winW() < 480;
  const isCompactBottom = () => winW() < 560;

  const leftPad = () => {
    if (winW() < 620) return 20;
    return sidebarExpanded() ? SIDEBAR_INSET : 56;
  };
  const rightPad = () => (winW() < 620 ? 20 : 28);

  const isYoutubeLink = () => {
    const q = searchQuery().trim().toLowerCase();
    return q.includes("youtube.com/") || q.includes("youtu.be/");
  };

  const filteredTracks = () => {
    const q = searchQuery().trim().toLowerCase();
    const tag = activeSearchFilter();
    if (!q && !tag) return [];
    return tracks().filter((t) => {
      const tagOk =
        !tag ||
        t.genre.toLowerCase().includes(tag.toLowerCase()) ||
        t.moods.some((m) => m.toLowerCase() === tag.toLowerCase());
      if (!q) return tagOk;
      const qOk =
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q) ||
        t.genre.toLowerCase().includes(q);
      return tagOk && qOk;
    });
  };

  const filteredOnline = () => {
    const mode = searchMode();
    const list = onlineResults();
    if (mode === "full") return list.filter((t) => !t.isPreview);
    if (mode === "catalog") return list.filter((t) => t.isPreview);
    return list;
  };

  const hasFilter = () => searchQuery().trim().length > 0 || Boolean(activeSearchFilter());

  return (
    <Scroll
      testID="search-screen"
      style={{ flex: 1, backgroundColor: "#000000" }}
      contentStyle={{
        paddingTop: isCompactBottom() ? 58 : 74,
        paddingLeft: leftPad(),
        paddingRight: rightPad(),
        paddingBottom: isCompactBottom() ? 92 : 48,
      }}
    >
      <View
        style={{
          flexDirection: isStacked() ? "column" : "row",
          gap: isStacked() ? 28 : 34,
          alignItems: "flex-start",
        }}
      >
        <View
          style={{
            width: isStacked() ? "100%" : "36%",
            maxWidth: isStacked() ? undefined : 380,
            minWidth: 0,
            gap: 18,
          }}
        >
          <Text style={{ color: "#ffffff", fontSize: 34, fontWeight: "700", letterSpacing: -0.6 }}>
            Search
          </Text>

          <View
            style={{
              height: 40,
              borderRadius: 20,
              backgroundColor: "#1d1d1f",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.06)",
              paddingHorizontal: 14,
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
            }}
          >
            <Icon name="search" size={15} color="rgba(255,255,255,0.52)" />
            <Input
              testID="search-input"
              value={searchQuery()}
              onChange={(e) => {
                searchQuery.set(e.value);
                if (e.value.trim()) activeSearchFilter.set(null);
                scheduleOnlineSearch(e.value);
              }}
              onSubmit={() => {
                const q = searchQuery();
                addSearchHistory(q);
                performOnlineSearch(q);
              }}
              placeholder="Songs, artists, albums, playlists, or a YouTube link"
              style={{
                flex: 1,
                color: "#ffffff",
                placeholderColor: "rgba(255,255,255,0.4)",
                fontSize: 12.5,
                height: 32,
              }}
            />
            <If when={searchQuery().length > 0 || Boolean(activeSearchFilter())}>
              <View
                role="button"
                accessibilityLabel="Clear search"
                onPress={() => {
                  searchQuery.set("");
                  activeSearchFilter.set(null);
                  scheduleOnlineSearch("");
                }}
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 11,
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                }}
                hoverStyle={{ backgroundColor: "rgba(255,255,255,0.12)" }}
              >
                <Icon name="close" size={12} color="rgba(255,255,255,0.65)" />
              </View>
            </If>
          </View>

          <If when={isYoutubeLink()}>
            <View
              role="button"
              onPress={() => showToast("YouTube link queued for stream preview")}
              style={{
                borderRadius: 12,
                backgroundColor: "#18181b",
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.1)",
                padding: 12,
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                cursor: "pointer",
              }}
              hoverStyle={{ backgroundColor: "rgba(255,255,255,0.08)" }}
            >
              <Icon name="video" size={16} color="#ef4444" />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ color: "#ffffff", fontSize: 13, fontWeight: "600" }}>
                  YouTube link detected
                </Text>
                <Text style={{ color: "rgba(255,255,255,0.52)", fontSize: 11.5, numberOfLines: 1 }}>
                  Tap to queue audio preview
                </Text>
              </View>
            </View>
          </If>

          <If when={Boolean(activeSearchFilter())}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View
                role="button"
                onPress={() => activeSearchFilter.set(null)}
                style={{
                  height: 28,
                  paddingHorizontal: 12,
                  borderRadius: 14,
                  backgroundColor: "#ffffff",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  cursor: "pointer",
                }}
              >
                <Text style={{ color: "#000000", fontSize: 12, fontWeight: "600" }}>
                  {activeSearchFilter()}
                </Text>
                <Icon name="close" size={11} color="#000000" />
              </View>
            </View>
          </If>

          <If when={!hasFilter()}>
            <View style={{ gap: 10, marginTop: 4 }}>
              <Each of={searchHistory()} key={(term) => term}>
                {(term) => (
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 8,
                      paddingVertical: 4,
                      paddingHorizontal: 4,
                      borderRadius: 10,
                    }}
                    hoverStyle={{ backgroundColor: "rgba(255,255,255,0.06)" }}
                  >
                    <View
                      role="button"
                      onPress={() => {
                        searchQuery.set(term());
                        activeSearchFilter.set(null);
                        performOnlineSearch(term());
                      }}
                      style={{
                        flex: 1,
                        minWidth: 0,
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 12,
                        cursor: "pointer",
                      }}
                    >
                      <View
                        style={{
                          width: 30,
                          height: 30,
                          borderRadius: 15,
                          backgroundColor: "#d4d4d4",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Icon name="clock" size={15} color="#18181b" />
                      </View>
                      <Text
                        style={{
                          flex: 1,
                          color: "#f4f4f5",
                          fontSize: 13.5,
                          fontWeight: "600",
                          numberOfLines: 1,
                        }}
                      >
                        {term()}
                      </Text>
                    </View>
                    <View
                      role="button"
                      accessibilityLabel={`Remove ${term()}`}
                      onPress={() => removeSearchHistory(term())}
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: 12,
                        alignItems: "center",
                        justifyContent: "center",
                        cursor: "pointer",
                      }}
                      hoverStyle={{ backgroundColor: "rgba(255,255,255,0.12)" }}
                    >
                      <Icon name="close" size={12} color="rgba(255,255,255,0.45)" />
                    </View>
                  </View>
                )}
              </Each>
            </View>
          </If>

          <If when={hasFilter() && !isYoutubeLink()}>
            <View style={{ gap: 10 }}>
              {/* Online source filter pills */}
              <If when={onlineResults().length > 0 || searchLoading()}>
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}
                >
                  {(
                    [
                      { id: "all", label: "All" },
                      { id: "full", label: "Full Audio" },
                      { id: "catalog", label: "Previews" },
                    ] as const
                  ).map((pill) => {
                    const active = () => searchMode() === pill.id;
                    return (
                      <View
                        role="button"
                        onPress={() => searchMode.set(pill.id)}
                        style={{
                          height: 24,
                          paddingHorizontal: 10,
                          borderRadius: 12,
                          backgroundColor: active() ? "#ffffff" : "rgba(255,255,255,0.09)",
                          alignItems: "center",
                          justifyContent: "center",
                          cursor: "pointer",
                        }}
                      >
                        <Text
                          style={{
                            color: active() ? "#000000" : "rgba(255,255,255,0.75)",
                            fontSize: 11,
                            fontWeight: "600",
                          }}
                        >
                          {pill.label}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </If>

              {/* Local library matches */}
              <If when={filteredTracks().length > 0}>
                <View style={{ gap: 4 }}>
                  <Each of={filteredTracks()} key={(t) => `local-${t.id}`}>
                    {(track) => (
                      <View
                        role="button"
                        onMouseEnter={() => preloadOnHover(track())}
                        onPress={() => {
                          addSearchHistory(searchQuery() || activeSearchFilter() || track().title);
                          playTrack(track().id);
                        }}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 12,
                          paddingVertical: 6,
                          paddingHorizontal: 6,
                          borderRadius: 10,
                          cursor: "pointer",
                        }}
                        hoverStyle={{ backgroundColor: "rgba(255,255,255,0.08)" }}
                      >
                        <AlbumArt
                          track={track()}
                          width={42}
                          height={42}
                          borderRadius={8}
                          showWordmark={false}
                        />
                        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                          <Text
                            style={{
                              color: "#ffffff",
                              fontSize: 13.5,
                              fontWeight: "600",
                              numberOfLines: 1,
                            }}
                          >
                            {track().title}
                          </Text>
                          <Text
                            style={{
                              color: "rgba(255,255,255,0.55)",
                              fontSize: 11.5,
                              numberOfLines: 1,
                            }}
                          >
                            {track().artist} · {track().album}
                          </Text>
                        </View>
                      </View>
                    )}
                  </Each>
                </View>
              </If>

              {/* Live online streaming results */}
              <If when={searchLoading()}>
                <Text
                  style={{ color: "rgba(255,255,255,0.55)", fontSize: 12, paddingHorizontal: 4 }}
                >
                  Searching…
                </Text>
              </If>

              <If when={filteredOnline().length > 0}>
                <View style={{ gap: 4 }}>
                  <Text
                    style={{
                      color: "rgba(255,255,255,0.48)",
                      fontSize: 11,
                      fontWeight: "700",
                      paddingHorizontal: 6,
                      marginTop: 2,
                    }}
                  >
                    ONLINE
                  </Text>
                  <Each of={filteredOnline()} key={(t) => `online-${t.id}`}>
                    {(track) => (
                      <View
                        role="button"
                        onMouseEnter={() => preloadOnHover(track())}
                        onPress={() => {
                          addSearchHistory(searchQuery() || activeSearchFilter() || track().title);
                          playStreamTrack(track());
                        }}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 12,
                          paddingVertical: 6,
                          paddingHorizontal: 6,
                          borderRadius: 10,
                          cursor: "pointer",
                        }}
                        hoverStyle={{ backgroundColor: "rgba(255,255,255,0.08)" }}
                      >
                        <AlbumArt
                          track={track()}
                          width={42}
                          height={42}
                          borderRadius={8}
                          showWordmark={false}
                        />
                        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                          <Text
                            style={{
                              color: "#ffffff",
                              fontSize: 13.5,
                              fontWeight: "600",
                              numberOfLines: 1,
                            }}
                          >
                            {track().title}
                          </Text>
                          <Text
                            style={{
                              color: "rgba(255,255,255,0.55)",
                              fontSize: 11.5,
                              numberOfLines: 1,
                            }}
                          >
                            {track().artist} · {formatTime(track().duration)}
                          </Text>
                        </View>
                        <View
                          style={{
                            paddingHorizontal: 7,
                            paddingVertical: 2,
                            borderRadius: 999,
                            backgroundColor: track().isPreview
                              ? "rgba(255,255,255,0.10)"
                              : "rgba(255,255,255,0.92)",
                            flexShrink: 0,
                          }}
                        >
                          <Text
                            style={{
                              color: track().isPreview ? "rgba(255,255,255,0.75)" : "#000000",
                              fontSize: 9.5,
                              fontWeight: "700",
                            }}
                          >
                            {track().isPreview ? "30S" : "FULL"}
                          </Text>
                        </View>
                      </View>
                    )}
                  </Each>
                </View>
              </If>

              <If
                when={
                  !searchLoading() && filteredTracks().length === 0 && filteredOnline().length === 0
                }
              >
                <Text style={{ color: "rgba(255,255,255,0.5)", fontSize: 13 }}>
                  {searchError() ?? "No matching tracks found."}
                </Text>
              </If>
            </View>
          </If>
        </View>

        {/* Right column: Moods & moments + Genres vibrant gradient cards */}
        <View style={{ flex: 1, minWidth: 0, width: "100%", gap: 22 }}>
          <View style={{ gap: 12 }}>
            <Text style={{ color: "#e4e4e7", fontSize: 14, fontWeight: "700" }}>
              Moods & moments
            </Text>
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                justifyContent: "space-between",
                gap: 10,
              }}
            >
              <Each of={MOOD_CARDS} key={(c) => c.id}>
                {(card) => <CategoryCard card={card()} fullWidth={isSingleColCards()} />}
              </Each>
            </View>
          </View>

          <View style={{ gap: 12 }}>
            <Text style={{ color: "#e4e4e7", fontSize: 14, fontWeight: "700" }}>Genres</Text>
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                justifyContent: "space-between",
                gap: 10,
              }}
            >
              <Each of={GENRE_CARDS} key={(c) => c.id}>
                {(card) => <CategoryCard card={card()} fullWidth={isSingleColCards()} />}
              </Each>
            </View>
          </View>
        </View>
      </View>
    </Scroll>
  );
}
