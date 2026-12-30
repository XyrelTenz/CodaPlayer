import { Text, View, windowSize } from "nsh";
import { GENRE_CARDS, MOOD_CARDS } from "../../core/data/catalog";
import {
  MOBILE_EDGE,
  activeSearchFilter,
  isMobile,
  performOnlineSearch,
  scheduleOnlineSearch,
  searchQuery,
  tracks,
} from "../../core/state";
import type { MoodCard } from "../../core/types/music";
import { AlbumArt } from "../../shared/components/AlbumArt";
import { SectionTitle } from "../../shared/components/Page";
import { GLASS } from "../../shared/glass";

const gridGap = () => (isMobile() ? 10 : 12);
/** In points on a phone: two shares of its width and the gap can add up to more than a row. */
const phoneCardWidth = () =>
  Math.floor((windowSize().width - MOBILE_EDGE * 2 - gridGap()) / 2);
/** Whether covers of the usual size would be on the longer names. */
const isTight = () => phoneCardWidth() < 176;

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
      {(track, index) => {
        const inFront = () => index() === picked().length - 1;
        const size = () => (isTight() ? (inFront() ? 44 : 38) : inFront() ? 50 : 44);
        return (
          <View
            accessibilityElementsHidden
            style={{
              position: "absolute",
              right: inFront() ? 9 : isTight() ? 37 : 46,
              top: inFront() ? 25 : 14,
              borderRadius: 11,
              transform: [{ rotate: inFront() ? "-4deg" : "-17deg" }],
              boxShadow: "0 4px 12px rgba(0, 0, 0, 0.34)",
              pointerEvents: "none",
            }}
          >
            <AlbumArt
              track={track()}
              width={size()}
              height={size()}
              borderRadius={11}
              showWordmark={false}
            />
          </View>
        );
      }}
    </Each>
  );
}

function CategoryCard(props: { card: MoodCard; covers?: number }) {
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
        width: isMobile() ? phoneCardWidth() : "47.8%",
        height: isMobile() ? 76 : 92,
        borderRadius: isMobile() ? 16 : 22,
        padding: isMobile() ? 14 : 16,
        justifyContent: isMobile() ? "center" : "flex-end",
        position: "relative",
        overflow: "hidden",
        backgroundColor: "#131315",
        backgroundImage: isMobile()
          ? `linear-gradient(170deg, ${props.card.gradientTo}d9 0%, ${props.card.gradientTo}80 100%)`
          : `radial-gradient(ellipse at 100% 0%, ${props.card.gradientFrom}e6 0%, ${props.card.gradientTo}8c 38%, ${props.card.gradientTo}2e 70%, ${props.card.gradientTo}14 100%)`,
        borderWidth: active() ? 2 : 1,
        borderColor: active() ? "#ffffff" : GLASS.hairline,
        cursor: "pointer",
        transitionProperty: "transform",
        transitionDuration: "140ms",
      }}
      hoverStyle={{ borderColor: "rgba(255, 255, 255, 0.34)" }}
      activeStyle={{ scale: 0.97 }}
    >
      <If when={props.covers !== undefined && isMobile()}>
        <MoodCovers mood={props.card.matchTag} from={props.covers ?? 0} />
      </If>
      <Text
        style={{
          color: GLASS.text,
          fontSize: isMobile() ? 15 : 16,
          lineHeight: 22,
          fontWeight: isMobile() ? "600" : "700",
          letterSpacing: -0.3,
          numberOfLines: 1,
        }}
      >
        {props.card.label}
      </Text>
    </View>
  );
}

export function GridTitle(props: { title: string }) {
  return (
    <If when={isMobile()} else={<SectionTitle title={props.title} />}>
      <View
        style={{
          paddingBottom: 14,
          marginBottom: 6,
          borderBottomWidth: 1,
          borderBottomColor: GLASS.hairline,
        }}
      >
        <Text
          style={{
            color: GLASS.text,
            fontSize: 21,
            lineHeight: 26,
            fontWeight: "700",
            letterSpacing: -0.9,
          }}
        >
          {props.title}
        </Text>
      </View>
    </If>
  );
}

export function MoodCards() {
  return (
    <View style={{ gap: isMobile() ? 34 : 22 }}>
      <View style={{ gap: 12 }}>
        <GridTitle title="Moods & moments" />
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            justifyContent: "space-between",
            gap: gridGap(),
          }}
        >
          <Each of={MOOD_CARDS} key={(c) => c.id}>
            {(card, index) => (
              <CategoryCard card={card()} covers={index()} />
            )}
          </Each>
        </View>
      </View>

      <View style={{ gap: 12 }}>
        <GridTitle title="Genres" />
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            justifyContent: "space-between",
            gap: gridGap(),
          }}
        >
          <Each of={GENRE_CARDS} key={(c) => c.id}>
            {(card) => <CategoryCard card={card()} />}
          </Each>
        </View>
      </View>
    </View>
  );
}
