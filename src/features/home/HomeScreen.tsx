import { Scroll, Text, View, windowSize } from "nsh";
import { HERO_TRACK_IDS } from "../../core/data/catalog";
import { createKeyedEntrance } from "../../core/motion";
import {
  currentTrackId,
  getTrack,
  heroIndex,
  isPlaying,
  mostPlayedTracks,
  playStreamTrack,
  playTrack,
  recentTracks,
  settings,
  sidebarExpanded,
  togglePlayPause,
  tracks,
  trendingTracks,
} from "../../core/state";
import type { Track } from "../../core/types/music";
import { AlbumArt } from "../../shared/components/AlbumArt";
import { Icon } from "../../shared/components/Icons";

function TrackCard(props: {
  track: Track;
  shelfKey: string;
  size: number;
  showPlays?: boolean;
  onPress?: () => void;
}) {
  const isCurrent = () => currentTrackId() === props.track.id;

  return (
    <View
      testID={`card-${props.shelfKey}-${props.track.id}`}
      role="button"
      accessibilityLabel={`Play ${props.track.title} by ${props.track.artist}`}
      onPress={() => (props.onPress ? props.onPress() : playTrack(props.track.id))}
      style={{
        width: props.size,
        flexShrink: 0,
        gap: 7,
        cursor: "pointer",
      }}
      activeStyle={{ scale: 0.96 }}
    >
      <View
        style={{
          width: props.size,
          height: props.size,
          borderRadius: 10,
          overflow: "hidden",
          position: "relative",
          borderWidth: isCurrent() ? 1.5 : 1,
          borderColor: isCurrent() ? "rgba(255,255,255,0.68)" : "rgba(255,255,255,0.06)",
        }}
      >
        <AlbumArt
          track={props.track}
          width={props.size}
          height={props.size}
          borderRadius={9}
        />
        <If when={isCurrent() && isPlaying()}>
          <View
            style={{
              position: "absolute",
              right: 8,
              bottom: 8,
              width: 26,
              height: 26,
              borderRadius: 13,
              backgroundColor: "rgba(0,0,0,0.72)",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon name="speaker" size={13} color="#ffffff" />
          </View>
        </If>
      </View>
      <View style={{ gap: 2 }}>
        <Text
          style={{
            color: isCurrent() ? "#ffffff" : "#f4f4f5",
            fontSize: 12.5,
            fontWeight: "600",
            numberOfLines: 1,
          }}
        >
          {props.track.title}
        </Text>
        <Text
          style={{
            color: "rgba(255,255,255,0.52)",
            fontSize: 11,
            numberOfLines: 1,
          }}
        >
          {props.showPlays
            ? `${props.track.artist} · ${props.track.plays} plays`
            : props.track.artist}
        </Text>
      </View>
    </View>
  );
}

export function HomeScreen() {
  const winW = () => windowSize().width || 1280;
  const winH = () => windowSize().height || 760;
  const isCompactBottom = () => winW() < 560;
  const isSmallWidth = () => winW() < 640;

  const leftPad = () => {
    if (winW() < 620) return 20;
    return sidebarExpanded() ? 76 : 36;
  };
  const rightPad = () => (isSmallWidth() ? 20 : 32);

  const heroHeight = () => {
    const h = winH();
    const w = winW();
    if (w < 640) return Math.max(300, Math.min(390, Math.round(h * 0.46)));
    return Math.max(390, Math.min(520, Math.round(h * 0.66)));
  };

  const greetingSize = () => {
    const w = winW();
    if (w < 540) return 28;
    if (w < 840) return 36;
    return 44;
  };

  const cardSize = () => {
    const w = winW();
    if (settings().compactCards) return 118;
    if (w < 520) return 116;
    if (w < 760) return 132;
    if (w < 1100) return 146;
    return 140;
  };

  const heroTracks = () =>
    HERO_TRACK_IDS.map((id) => getTrack(id)).filter((t): t is Track => Boolean(t));

  const heroTrack = () => {
    const list = heroTracks();
    if (list.length === 0) return tracks()[0];
    return list[heroIndex() % list.length];
  };

  const heroMotion = createKeyedEntrance(heroIndex, 420);

  const isHeroPlaying = () =>
    currentTrackId() === heroTrack().id && isPlaying();

  const jumpBackIn = () => [...tracks()].reverse().slice(0, 8);

  return (
    <Scroll
      testID="home-screen"
      style={{ flex: 1, backgroundColor: "#000000" }}
      contentStyle={{ paddingBottom: isCompactBottom() ? 92 : 48 }}
    >
      <View
        style={{
          width: "100%",
          height: heroHeight(),
          position: "relative",
          overflow: "hidden",
          backgroundColor: "#000000",
        }}
      >
        <View
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            opacity: heroMotion.interpolate({
              inputRange: [0, 1],
              outputRange: [0.35, 1],
            }),
            transform: [
              {
                scale: heroMotion.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1.03, 1],
                }),
              },
            ],
          }}
        >
          <AlbumArt
            track={heroTrack()}
            flexFill
            borderRadius={0}
            heroMode
            showWordmark={false}
          />
        </View>

        {/* Bottom fade into pure OLED black */}
        <View
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: "62%",
            backgroundImage:
              "linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0.45) 45%, rgba(0,0,0,0.88) 78%, #000000 100%)",
            pointerEvents: "none",
          }}
        />

        {/* Top vignette for chrome legibility */}
        <View
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 110,
            backgroundImage:
              "linear-gradient(to bottom, rgba(0,0,0,0.52) 0%, rgba(0,0,0,0) 100%)",
            pointerEvents: "none",
          }}
        />

        {/* Hero text + Play pill + 7 dots */}
        <View
          style={{
            position: "absolute",
            left: leftPad(),
            right: rightPad(),
            bottom: isSmallWidth() ? 22 : 34,
            flexDirection: isSmallWidth() ? "column" : "row",
            alignItems: isSmallWidth() ? "flex-start" : "flex-end",
            justifyContent: "space-between",
            gap: 16,
          }}
        >
          <View
            style={{
              gap: 8,
              opacity: heroMotion,
              transform: [
                {
                  translateY: heroMotion.interpolate({
                    inputRange: [0, 1],
                    outputRange: [10, 0],
                  }),
                },
              ],
            }}
          >
            <Text
              style={{
                color: "#ffffff",
                fontSize: greetingSize(),
                fontWeight: "700",
                letterSpacing: -0.8,
                numberOfLines: 1,
              }}
            >
              Hello, {settings().profileName || "You"}
            </Text>
            <Text
              style={{
                color: "rgba(255,255,255,0.72)",
                fontSize: isSmallWidth() ? 15 : 18,
                fontWeight: "600",
                numberOfLines: 1,
              }}
            >
              Continue {heroTrack().title}
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 6 }}>
              <View
                testID="hero-play-btn"
                role="button"
                accessibilityLabel={isHeroPlaying() ? "Pause hero track" : "Play hero track"}
                onPress={() => {
                  if (currentTrackId() === heroTrack().id) togglePlayPause();
                  else playTrack(heroTrack().id);
                }}
                style={{
                  height: 36,
                  paddingHorizontal: 18,
                  borderRadius: 18,
                  backgroundColor: "rgba(218, 218, 222, 0.72)",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  cursor: "pointer",
                }}
                hoverStyle={{ backgroundColor: "#ffffff" }}
                activeStyle={{ scale: 0.95 }}
              >
                <Icon name={isHeroPlaying() ? "pause" : "play"} size={13} color="#111113" />
                <Text style={{ color: "#111113", fontSize: 13.5, fontWeight: "600" }}>
                  {isHeroPlaying() ? "Pause" : "Play"}
                </Text>
              </View>
            </View>
          </View>

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              paddingBottom: isSmallWidth() ? 0 : 8,
            }}
          >
            <Each of={heroTracks()} key={(t) => t.id}>
              {(t, idx) => {
                const active = () => heroIndex() === idx();
                return (
                  <View
                    testID={`hero-dot-${idx()}`}
                    role="button"
                    accessibilityLabel={`Show featured track ${t().title}`}
                    onPress={() => heroIndex.set(idx())}
                    style={{
                      width: active() ? 16 : 5,
                      height: 5,
                      borderRadius: 2.5,
                      backgroundColor: active()
                        ? "#ffffff"
                        : "rgba(255,255,255,0.4)",
                      cursor: "pointer",
                      transitionProperty: "background-color, transform",
                      transitionDuration: 180,
                    }}
                  />
                );
              }}
            </Each>
          </View>
        </View>
      </View>

      {/* Shelves */}
      <View
        style={{
          paddingLeft: leftPad(),
          paddingRight: rightPad(),
          paddingTop: 10,
          gap: 30,
        }}
      >
        <View style={{ gap: 14 }}>
          <Text style={{ color: "#f4f4f5", fontSize: 16, fontWeight: "700" }}>
            Recently played
          </Text>
          <Scroll
            horizontal
            scrollbar={false}
            contentStyle={{ flexDirection: "row", gap: 16, paddingRight: 16 }}
          >
            <Each of={recentTracks()} key={(t) => `recent-${t.id}`}>
              {(track) => <TrackCard track={track()} shelfKey="recent" size={cardSize()} />}
            </Each>
          </Scroll>
        </View>

        <View style={{ gap: 14 }}>
          <Text style={{ color: "#f4f4f5", fontSize: 16, fontWeight: "700" }}>
            Most played
          </Text>
          <Scroll
            horizontal
            scrollbar={false}
            contentStyle={{ flexDirection: "row", gap: 16, paddingRight: 16 }}
          >
            <Each of={mostPlayedTracks()} key={(t) => `most-${t.id}`}>
              {(track) => (
                <TrackCard track={track()} shelfKey="most" size={cardSize()} showPlays />
              )}
            </Each>
          </Scroll>
        </View>

        <If when={trendingTracks().length > 0}>
          <View style={{ gap: 14 }}>
            <Text style={{ color: "#f4f4f5", fontSize: 16, fontWeight: "700" }}>
              Trending full tracks
            </Text>
            <Scroll
              horizontal
              scrollbar={false}
              contentStyle={{ flexDirection: "row", gap: 16, paddingRight: 16 }}
            >
              <Each of={trendingTracks()} key={(t) => `trend-${t.id}`}>
                {(track) => (
                  <TrackCard
                    track={track()}
                    shelfKey="trend"
                    size={cardSize()}
                    onPress={() => playStreamTrack(track())}
                  />
                )}
              </Each>
            </Scroll>
          </View>
        </If>

        <View style={{ gap: 14 }}>
          <Text style={{ color: "#f4f4f5", fontSize: 16, fontWeight: "700" }}>
            Jump back in
          </Text>
          <Scroll
            horizontal
            scrollbar={false}
            contentStyle={{ flexDirection: "row", gap: 16, paddingRight: 16 }}
          >
            <Each of={jumpBackIn()} key={(t) => `jump-${t.id}`}>
              {(track) => <TrackCard track={track()} shelfKey="jump" size={cardSize()} />}
            </Each>
          </Scroll>
        </View>
      </View>
    </Scroll>
  );
}
