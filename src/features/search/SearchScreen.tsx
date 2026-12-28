import { Text, View, windowSize } from "nsh";
import { Input } from "nsh/base";
import { GENRE_CARDS, MOOD_CARDS } from "../../core/data/catalog";
import {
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
  tracks,
} from "../../core/state";
import type { MoodCard } from "../../core/types/music";
import { formatTime } from "../../core/utils/format";
import { Glide } from "../../shared/components/Glide";
import { Icon } from "../../shared/components/Icons";
import {
  Page,
  PageTitle,
  RoundButton,
  SectionTitle,
  TrackRow,
} from "../../shared/components/Page";
import { GLASS, glassPane } from "../../shared/glass";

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
        width: props.fullWidth ? "100%" : "47.8%",
        height: 92,
        borderRadius: 22,
        padding: 16,
        justifyContent: "flex-end",
        position: "relative",
        overflow: "hidden",
        backgroundColor: "#131315",
        // Dark glass with the mood's light coming in at one corner
        backgroundImage: `radial-gradient(ellipse at 100% 0%, ${props.card.gradientFrom}e6 0%, ${props.card.gradientTo}8c 38%, ${props.card.gradientTo}2e 70%, ${props.card.gradientTo}14 100%)`,
        borderWidth: active() ? 2 : 1,
        borderColor: active() ? "#ffffff" : GLASS.hairline,
        cursor: "pointer",
        transitionProperty: "transform",
        transitionDuration: "140ms",
      }}
      hoverStyle={{ borderColor: "rgba(255, 255, 255, 0.34)" }}
      activeStyle={{ scale: 0.97 }}
    >
      <Text
        style={{
          color: GLASS.text,
          fontSize: 16,
          lineHeight: 22,
          fontWeight: "700",
          letterSpacing: -0.3,
          numberOfLines: 1,
        }}
      >
        {props.card.label}
      </Text>
    </View>
  );
}

/** Which of the online results show. */
const RESULT_MODES = [
  { id: "all", label: "All" },
  { id: "full", label: "Full Audio" },
  { id: "catalog", label: "Previews" },
] as const;

export function SearchScreen() {
  const winW = () => windowSize().width || 1280;
  const isStacked = () => winW() < 860;
  const isSingleColCards = () => winW() < 480;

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
    <Page testID="search-screen">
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
          <PageTitle title="Search" />

          <View
            style={[
              glassPane(25),
              {
                height: 50,
                paddingLeft: 18,
                paddingRight: 8,
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
              },
            ]}
            focusWithinStyle={{ borderColor: "rgba(255, 255, 255, 0.42)" }}
          >
            <Icon name="search" size={18} color={GLASS.icon} />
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
                placeholderColor: "rgba(255,255,255,0.5)",
                fontSize: 14,
                height: 40,
              }}
            />
            <If when={searchQuery().length > 0 || Boolean(activeSearchFilter())}>
              <RoundButton
                icon="close"
                label="Clear search"
                size={32}
                onPress={() => {
                  searchQuery.set("");
                  activeSearchFilter.set(null);
                  scheduleOnlineSearch("");
                }}
              />
            </If>
          </View>

          <If when={isYoutubeLink()}>
            <View
              role="button"
              onPress={() => showToast("YouTube link queued for stream preview")}
              style={[
                glassPane(20),
                {
                  padding: 16,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 14,
                  cursor: "pointer",
                },
              ]}
              hoverStyle={{ backgroundColor: GLASS.fillHover }}
            >
              <Icon name="video" size={20} color="#f87171" />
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
                  height: 34,
                  paddingHorizontal: 16,
                  borderRadius: 17,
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
            <View style={{ gap: 4 }}>
              <Each of={searchHistory()} key={(term) => term}>
                {(term) => (
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 8,
                      padding: 6,
                      marginHorizontal: -6,
                      borderRadius: 22,
                    }}
                    hoverStyle={{ backgroundColor: GLASS.fillHover }}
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
                          width: 36,
                          height: 36,
                          borderRadius: 18,
                          backgroundColor: GLASS.fill,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Icon name="clock" size={16} color={GLASS.icon} />
                      </View>
                      <Text
                        style={{
                          flex: 1,
                          color: GLASS.text,
                          fontSize: 14.5,
                          lineHeight: 20,
                          fontWeight: "600",
                          numberOfLines: 1,
                        }}
                      >
                        {term()}
                      </Text>
                    </View>
                    <RoundButton
                      icon="close"
                      label={`Remove ${term()}`}
                      size={30}
                      onPress={() => removeSearchHistory(term())}
                    />
                  </View>
                )}
              </Each>
            </View>
          </If>

          <If when={hasFilter() && !isYoutubeLink()}>
            <View style={{ gap: 10 }}>
              {/* Online source filter pills */}
              <If when={onlineResults().length > 0 || searchLoading()}>
                <View style={[glassPane(20), { overflow: "hidden", alignSelf: "flex-start" }]}>
                  <Glide
                    items={RESULT_MODES}
                    value={searchMode()}
                    onChange={(id) => searchMode.set(id)}
                    radius={15}
                    testID={(mode) => `search-mode-${mode.id}`}
                    label={(mode) => `Show ${mode.label}`}
                    style={{ flexDirection: "row", padding: 4, gap: 2 }}
                    itemStyle={{
                      height: 30,
                      paddingHorizontal: 14,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {(mode, marked) => (
                      <Text
                        style={{
                          color: marked ? GLASS.ink : GLASS.text,
                          fontSize: 12.5,
                          lineHeight: 18,
                          fontWeight: "600",
                        }}
                      >
                        {mode.label}
                      </Text>
                    )}
                  </Glide>
                </View>
              </If>

              {/* Local library matches */}
              <If when={filteredTracks().length > 0}>
                <View style={{ gap: 4 }}>
                  <Each of={filteredTracks()} key={(t) => `local-${t.id}`}>
                    {(track) => (
                      <TrackRow
                        track={track()}
                        subtitle={`${track().artist} · ${track().album}`}
                        onMouseEnter={() => preloadOnHover(track())}
                        onPress={() => {
                          addSearchHistory(searchQuery() || activeSearchFilter() || track().title);
                          playTrack(track().id);
                        }}
                      />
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
                  <SectionTitle title="Online" />
                  <Each of={filteredOnline()} key={(t) => `online-${t.id}`}>
                    {(track) => (
                      <TrackRow
                        track={track()}
                        subtitle={`${track().artist} · ${formatTime(track().duration)}`}
                        onMouseEnter={() => preloadOnHover(track())}
                        onPress={() => {
                          addSearchHistory(searchQuery() || activeSearchFilter() || track().title);
                          playStreamTrack(track());
                        }}
                        trailing={
                          <View
                            style={{
                              paddingHorizontal: 9,
                              paddingVertical: 3,
                              borderRadius: 10,
                              backgroundColor: track().isPreview ? GLASS.fillHover : GLASS.cream,
                              flexShrink: 0,
                            }}
                          >
                            <Text
                              style={{
                                color: track().isPreview ? GLASS.text : GLASS.ink,
                                fontSize: 11,
                                fontWeight: "700",
                              }}
                            >
                              {track().isPreview ? "30S" : "FULL"}
                            </Text>
                          </View>
                        }
                      />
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
            <SectionTitle title="Moods & moments" />
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                justifyContent: "space-between",
                gap: 12,
              }}
            >
              <Each of={MOOD_CARDS} key={(c) => c.id}>
                {(card) => <CategoryCard card={card()} fullWidth={isSingleColCards()} />}
              </Each>
            </View>
          </View>

          <View style={{ gap: 12 }}>
            <SectionTitle title="Genres" />
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                justifyContent: "space-between",
                gap: 12,
              }}
            >
              <Each of={GENRE_CARDS} key={(c) => c.id}>
                {(card) => <CategoryCard card={card()} fullWidth={isSingleColCards()} />}
              </Each>
            </View>
          </View>
        </View>
      </View>
    </Page>
  );
}
