import { Scroll, Text, View, windowSize } from "nsh";
import { HERO_TRACK_IDS } from "../../core/data/catalog";
import { createKeyedEntrance } from "../../core/motion";
import {
  MOBILE_EDGE,
  pageFoot,
  SIDEBAR_INSET,
  currentTrackId,
  getTrack,
  heroIndex,
  isMobile,
  isPlaying,
  mostPlayedTracks,
  playStreamTrack,
  playTrack,
  preloadOnHover,
  recentTracks,
  settings,
  sidebarExpanded,
  songsToTry,
  togglePlayPause,
  tracks,
  trendingTracks,
} from "../../core/state";
import type { Track } from "../../core/types/music";
import { AlbumArt } from "../../shared/components/AlbumArt";
import { Icon } from "../../shared/components/Icons";
import { PillButton, SectionTitle, Shelf } from "../../shared/components/Page";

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
      onMouseEnter={() => preloadOnHover(props.track)}
      onPress={() => (props.onPress ? props.onPress() : playTrack(props.track.id))}
      style={{
        width: props.size,
        flexShrink: 0,
        gap: 7,
        cursor: "pointer",
      }}
      activeStyle={{ scale: 0.97 }}
    >
      <View
        style={{
          width: props.size,
          height: props.size,
          borderRadius: 18,
          overflow: "hidden",
          position: "relative",
          borderWidth: isCurrent() ? 1.5 : 1,
          borderColor: isCurrent() ? "rgba(255,255,255,0.68)" : "rgba(255,255,255,0.06)",
        }}
      >
        <AlbumArt track={props.track} width={props.size} height={props.size} borderRadius={17} />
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
            ? `${props.track.artist} · ${props.track.plays} ${props.track.plays === 1 ? "play" : "plays"}`
            : props.track.artist}
        </Text>
      </View>
    </View>
  );
}

export function HomeScreen() {
  const winW = () => windowSize().width || 1280;
  const winH = () => windowSize().height || 760;
  const isSmallWidth = () => winW() < 640;

  const leftPad = () => {
    if (isMobile()) return MOBILE_EDGE;
    return sidebarExpanded() ? SIDEBAR_INSET : 36;
  };
  const rightPad = () => (isMobile() ? MOBILE_EDGE : 32);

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
    if (isMobile()) return 148;
    if (w < 760) return 132;
    if (w < 1100) return 146;
    return 140;
  };

  const hasHistory = () => recentTracks().length > 0;
  const heroTracks = () =>
    hasHistory()
      ? recentTracks().slice(0, HERO_TRACK_IDS.length)
      : HERO_TRACK_IDS.map((id) => getTrack(id)).filter((t): t is Track => Boolean(t));

  const heroTrack = () => {
    const list = heroTracks();
    if (list.length === 0) return tracks()[0];
    return list[heroIndex() % list.length];
  };

  const heroMotion = createKeyedEntrance(heroIndex, 420);

  const isHeroPlaying = () => currentTrackId() === heroTrack().id && isPlaying();

  return (
    <Scroll
      testID="home-screen"
      style={{ flex: 1, backgroundColor: "#000000" }}
      contentStyle={{ paddingBottom: pageFoot(48) }}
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
          <AlbumArt track={heroTrack()} flexFill borderRadius={0} heroMode showWordmark={false} />
        </View>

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

        <View
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 110,
            backgroundImage: "linear-gradient(to bottom, rgba(0,0,0,0.52) 0%, rgba(0,0,0,0) 100%)",
            pointerEvents: "none",
          }}
        />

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
              {hasHistory() ? "Continue" : "Start with"} {heroTrack().title}
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 6 }}>
              <PillButton
                testID="hero-play-btn"
                primary
                icon={isHeroPlaying() ? "pause" : "play"}
                label={isHeroPlaying() ? "Pause" : "Play"}
                name={isHeroPlaying() ? "Pause hero track" : "Play hero track"}
                onMouseEnter={() => preloadOnHover(heroTrack())}
                onPress={() => {
                  if (currentTrackId() === heroTrack().id) togglePlayPause();
                  else {
                    playTrack(heroTrack().id);
                    // It is the last played song now, and those come first
                    heroIndex.set(0);
                  }
                }}
              />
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
            <Each of={heroTracks().length > 1 ? heroTracks() : []} key={(t) => t.id}>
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
                      backgroundColor: active() ? "#ffffff" : "rgba(255,255,255,0.4)",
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

      <View
        style={{
          paddingLeft: leftPad(),
          paddingRight: rightPad(),
          paddingTop: 10,
          gap: 30,
        }}
      >
        <If when={recentTracks().length > 0}>
          <View style={{ gap: 14 }}>
            <SectionTitle title="Recently played" />
            <Shelf>
              <Each of={recentTracks()} key={(t) => `recent-${t.id}`}>
                {(track) => <TrackCard track={track()} shelfKey="recent" size={cardSize()} />}
              </Each>
            </Shelf>
          </View>
        </If>

        <If when={mostPlayedTracks().length > 0}>
          <View style={{ gap: 14 }}>
            <SectionTitle title="Most played" />
            <Shelf>
              <Each of={mostPlayedTracks()} key={(t) => `most-${t.id}`}>
                {(track) => <TrackCard track={track()} shelfKey="most" size={cardSize()} showPlays />}
              </Each>
            </Shelf>
          </View>
        </If>

        <If when={trendingTracks().length > 0}>
          <View style={{ gap: 14 }}>
            <SectionTitle title="Trending full tracks" />
            <Shelf>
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
            </Shelf>
          </View>
        </If>

        <If when={songsToTry().length > 0}>
          <View style={{ gap: 14 }}>
            <SectionTitle title="Songs to try" />
            <Shelf>
              <Each of={songsToTry()} key={(t) => `try-${t.id}`}>
                {(track) => <TrackCard track={track()} shelfKey="try" size={cardSize()} />}
              </Each>
            </Shelf>
          </View>
        </If>
      </View>
    </Scroll>
  );
}
