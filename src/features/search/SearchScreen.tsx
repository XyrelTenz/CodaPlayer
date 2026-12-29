import { Text, View, windowSize } from "nsh";
import { Input } from "nsh/base";
import { GENRE_CARDS, MOOD_CARDS } from "../../core/data/catalog";
import {
  activeSearchFilter,
  addSearchHistory,
  isMobile,
  performOnlineSearch,
  removeSearchHistory,
  scheduleOnlineSearch,
  searchHistory,
  searchQuery,
  showToast,
  tracks,
} from "../../core/state";
import type { MoodCard } from "../../core/types/music";
import { AlbumArt } from "../../shared/components/AlbumArt";
import { Icon } from "../../shared/components/Icons";
import {
  Page,
  PageTitle,
  RoundButton,
  SectionTitle,
} from "../../shared/components/Page";
import { GLASS, glassPane } from "../../shared/glass";
import { SearchResults } from "./SearchResults";

const COVER = 46;
/** Covers of two songs in this mood, thrown on the card's right side. */
function MoodCovers(props: { mood: string; from: number }) {
  const picked = () => {
    const found = tracks().filter((track) => track.moods.includes(props.mood));
    // Not the same two on every card
    const first = found.length > 0 ? props.from % found.length : 0;
    return [...found.slice(first), ...found.slice(0, first)].slice(0, 2).reverse();
  };
  return (
    <Each of={picked()} key={(track) => track.id}>
      {(track, index) => (
        <View
          accessibilityElementsHidden
          style={{
            position: "absolute",
            right: index() === picked().length - 1 ? 8 : 34,
            top: index() === picked().length - 1 ? 27 : 13,
            borderRadius: 13,
            transform: [{ rotate: index() === picked().length - 1 ? "8deg" : "-14deg" }],
            boxShadow: "0 6px 16px rgba(0, 0, 0, 0.4)",
            pointerEvents: "none",
          }}
        >
          <AlbumArt
            track={track()}
            width={COVER}
            height={COVER}
            borderRadius={13}
            showWordmark={false}
          />
        </View>
      )}
    </Each>
  );
}

function CategoryCard(props: { card: MoodCard; fullWidth: boolean; covers?: number }) {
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
        height: isMobile() ? 88 : 92,
        borderRadius: 22,
        padding: 16,
        justifyContent: isMobile() ? "center" : "flex-end",
        position: "relative",
        overflow: "hidden",
        backgroundColor: "#131315",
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
      <If when={props.covers !== undefined && isMobile()}>
        <MoodCovers mood={props.card.matchTag} from={props.covers ?? 0} />
      </If>
    </View>
  );
}

function History() {
  return (
    <View style={{ gap: 4 }}>
      <Each of={searchHistory()} key={(term) => term}>
        {(term) => (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              padding: 6,
              // Puts the remove button under the one that clears the search field
              paddingRight: 16,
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
  );
}

export function SearchScreen() {
  const winW = () => windowSize().width || 1280;
  const isStacked = () => winW() < 860;
  const hasRoomForHistory = () => winW() >= 1080;
  const isSingleColCards = () => winW() < 360;

  const isYoutubeLink = () => {
    const q = searchQuery().trim().toLowerCase();
    return q.includes("youtube.com/") || q.includes("youtu.be/");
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
            width: isStacked() ? "100%" : hasFilter() ? undefined : "36%",
            flex: !isStacked() && hasFilter() ? 1 : undefined,
            maxWidth: isStacked() ? undefined : hasFilter() ? undefined : 380,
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
                width: "100%",
                // As wide with results as without, so that typing moves nothing
                maxWidth: isStacked() ? undefined : 380,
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
              placeholder="Songs, artists, albums, playlists"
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

          <If when={!hasFilter()} else={<If when={!isYoutubeLink()}>{<SearchResults />}</If>}>
            <History />
          </If>
        </View>

        <If
          when={!hasFilter()}
          else={
            <If when={hasRoomForHistory()}>
              <View style={{ width: 280, flexShrink: 0, paddingTop: 64, gap: 15 }}>
                {/* As tall as the search field beside it, which puts the list beside the filters */}
                <View style={{ height: 50, justifyContent: "center" }}>
                  <SectionTitle title="Recent searches" />
                </View>
                <History />
              </View>
            </If>
          }
        >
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
                  {(card, index) => (
                    <CategoryCard card={card()} fullWidth={isSingleColCards()} covers={index()} />
                  )}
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
        </If>
      </View>
    </Page>
  );
}
