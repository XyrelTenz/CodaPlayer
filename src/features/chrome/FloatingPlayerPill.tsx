import { Text, View, createAnimatedValue, effect, reduceMotion } from "nsh";
import { EASE_OUT_EXPO } from "../../core/motion";
import {
  activeMatugen,
  currentTime,
  currentTrack,
  currentTrackId,
  cycleRepeatMode,
  duration,
  isPlaying,
  nowPlayingOpen,
  nowPlayingPanel,
  openNowPlaying,
  repeatMode,
  shuffle,
  skipNext,
  skipPrev,
  togglePlayPause,
  toggleShuffle,
} from "../../core/state";
import { AlbumArt } from "../../shared/components/AlbumArt";
import { Icon } from "../../shared/components/Icons";
import {
  pillContentOpacity,
  pillMetrics,
  pillOpacity,
  pillScale,
  pillShown,
  pillSqueezed,
  pillTint,
} from "../now-playing/playerMorph";

const PADDING_LEFT = 6;

export function FloatingPlayerPill() {
  const isBottomDocked = () => pillMetrics().docked;
  const isCompactTop = () => pillMetrics().compact;
  const isMediumTop = () => pillMetrics().medium;
  const height = () => pillMetrics().height;
  const paddingRight = () => (isCompactTop() ? 8 : 12);

  const trackPulse = createAnimatedValue(1);
  let lastTrack = currentTrackId();
  effect(() => {
    const id = currentTrackId();
    if (id === lastTrack) return;
    lastTrack = id;
    if (reduceMotion() || nowPlayingOpen()) return;
    trackPulse.set(0.96);
    trackPulse.timing(1, { duration: 200, easing: EASE_OUT_EXPO });
  });

  const progressRatio = () => {
    const d = duration();
    if (!Number.isFinite(d) || d <= 0) return 0;
    return Math.max(0, Math.min(1, currentTime() / d));
  };

  return (
    // Full-width strip that keeps the pill centered, so both ends squeeze in evenly
    <View
      testID="mini-player-container"
      accessibilityElementsHidden={!pillShown()}
      style={{
        position: "absolute",
        top: pillMetrics().top,
        left: 0,
        right: 0,
        height: height(),
        alignItems: "center",
        zIndex: 72,
        pointerEvents: "none",
        visibility: pillShown() ? "visible" : "hidden",
      }}
    >
      <View
        testID="mini-player"
        style={{
          width: pillSqueezed() ? height() : pillMetrics().width,
          height: height(),
          opacity: pillOpacity,
          pointerEvents: nowPlayingOpen() ? "none" : "auto",
          transform: [{ scale: pillScale }, { scale: trackPulse }],
          borderRadius: height() / 2,
          backgroundColor: pillTint.interpolate({
            inputRange: [0, 1],
            outputRange: ["rgba(22, 22, 24, 0.94)", activeMatugen().primary],
          }),
          borderWidth: 1,
          borderColor: pillTint.interpolate({
            inputRange: [0, 1],
            outputRange: ["rgba(255, 255, 255, 0.10)", activeMatugen().primary],
          }),
          boxShadow: "0 8px 24px rgba(0, 0, 0, 0.45)",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
      >
        {/* As wide as the resting pill, so squeezing it clips the contents instead of reflowing them */}
        <View
          style={{
            width: pillMetrics().width - 2,
            flexShrink: 0,
            height: "100%",
            paddingLeft: PADDING_LEFT,
            paddingRight: paddingRight(),
            flexDirection: "row",
            alignItems: "center",
            gap: isCompactTop() ? 6 : 8,
            opacity: pillContentOpacity,
          }}
        >
            {/* Open Now Playing target */}
            <View
              testID="mini-player-open"
              role="button"
              accessibilityLabel={`Open player for ${currentTrack().title}`}
              onPress={() => openNowPlaying()}
              style={{
                flex: 1,
                minWidth: 0,
                flexDirection: "row",
                alignItems: "center",
                gap: 9,
                height: "100%",
                cursor: "pointer",
              }}
              activeStyle={{ opacity: 0.78 }}
            >
              <AlbumArt
                track={currentTrack()}
                width={isBottomDocked() ? 38 : 32}
                height={isBottomDocked() ? 38 : 32}
                borderRadius={isBottomDocked() ? 19 : 8}
                showWordmark={false}
              />
              <View style={{ flex: 1, minWidth: 0, justifyContent: "center" }}>
                <Text
                  style={{
                    color: "#f5f5f5",
                    fontSize: 12,
                    fontWeight: "600",
                    numberOfLines: 1,
                  }}
                >
                  {currentTrack().title}
                </Text>
                <Text
                  style={{
                    color: "rgba(255,255,255,0.56)",
                    fontSize: 10.5,
                    numberOfLines: 1,
                  }}
                >
                  {currentTrack().artist}
                </Text>
              </View>
            </View>

            {/* Primary playback transport */}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 2, flexShrink: 0 }}>
              <If when={!isCompactTop()}>
                <View
                  testID="mini-prev"
                  role="button"
                  accessibilityLabel="Previous track"
                  onPress={() => skipPrev()}
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: 13,
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                  }}
                  hoverStyle={{ backgroundColor: "rgba(255,255,255,0.12)" }}
                  activeStyle={{ scale: 0.9 }}
                >
                  <Icon name="skip-back" size={13} color="#e4e4e7" />
                </View>
              </If>

              <View
                testID="mini-play-pause"
                role="button"
                accessibilityLabel={isPlaying() ? "Pause" : "Play"}
                onPress={() => togglePlayPause()}
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                }}
                hoverStyle={{ backgroundColor: "rgba(255,255,255,0.14)" }}
                activeStyle={{ scale: 0.9 }}
              >
                <Icon name={isPlaying() ? "pause" : "play"} size={14} color="#ffffff" />
              </View>

              <View
                testID="mini-next"
                role="button"
                accessibilityLabel="Next track"
                onPress={() => skipNext()}
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 13,
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                }}
                hoverStyle={{ backgroundColor: "rgba(255,255,255,0.12)" }}
                activeStyle={{ scale: 0.9 }}
              >
                <Icon name="skip-forward" size={13} color="#e4e4e7" />
              </View>
            </View>

            {/* Secondary pill controls */}
            <If when={!isCompactTop() && !isBottomDocked()}>
              <View
                style={{
                  width: 1,
                  height: 16,
                  backgroundColor: "rgba(255,255,255,0.12)",
                  flexShrink: 0,
                }}
              />
              <View style={{ flexDirection: "row", alignItems: "center", gap: 2, flexShrink: 0 }}>
                <View
                  testID="mini-shuffle"
                  role="button"
                  accessibilityLabel="Toggle shuffle"
                  onPress={() => toggleShuffle()}
                  style={{
                    width: 25,
                    height: 25,
                    borderRadius: 12.5,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: shuffle() ? "rgba(255,255,255,0.16)" : "transparent",
                    cursor: "pointer",
                  }}
                  hoverStyle={{ backgroundColor: "rgba(255,255,255,0.12)" }}
                  activeStyle={{ scale: 0.9 }}
                >
                  <Icon
                    name="shuffle"
                    size={12}
                    color={shuffle() ? "#ffffff" : "rgba(255,255,255,0.58)"}
                  />
                </View>

                <If when={!isMediumTop()}>
                  <View
                    testID="mini-repeat"
                    role="button"
                    accessibilityLabel="Cycle repeat mode"
                    onPress={() => cycleRepeatMode()}
                    style={{
                      width: 25,
                      height: 25,
                      borderRadius: 12.5,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor:
                        repeatMode() !== "off" ? "rgba(255,255,255,0.16)" : "transparent",
                      cursor: "pointer",
                    }}
                    hoverStyle={{ backgroundColor: "rgba(255,255,255,0.12)" }}
                    activeStyle={{ scale: 0.9 }}
                  >
                    <Icon
                      name={repeatMode() === "one" ? "repeat-one" : "repeat"}
                      size={12}
                      color={repeatMode() !== "off" ? "#ffffff" : "rgba(255,255,255,0.58)"}
                    />
                  </View>
                </If>

                <View
                  testID="mini-queue"
                  role="button"
                  accessibilityLabel="Open queue"
                  onPress={() => openNowPlaying("queue")}
                  style={{
                    width: 25,
                    height: 25,
                    borderRadius: 12.5,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor:
                      nowPlayingOpen() && nowPlayingPanel() === "queue"
                        ? "rgba(255,255,255,0.20)"
                        : "transparent",
                    cursor: "pointer",
                  }}
                  hoverStyle={{ backgroundColor: "rgba(255,255,255,0.12)" }}
                  activeStyle={{ scale: 0.9 }}
                >
                  <Icon name="queue" size={12.5} color="rgba(255,255,255,0.74)" />
                </View>

                <View
                  testID="mini-lyrics"
                  role="button"
                  accessibilityLabel="Open lyrics"
                  onPress={() => openNowPlaying("lyrics")}
                  style={{
                    width: 25,
                    height: 25,
                    borderRadius: 12.5,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor:
                      nowPlayingOpen() && nowPlayingPanel() === "lyrics"
                        ? "rgba(255,255,255,0.20)"
                        : "transparent",
                    cursor: "pointer",
                  }}
                  hoverStyle={{ backgroundColor: "rgba(255,255,255,0.12)" }}
                  activeStyle={{ scale: 0.9 }}
                >
                  <Icon name="lyrics" size={12.5} color="rgba(255,255,255,0.74)" />
                </View>
              </View>
            </If>

            {/* Bottom progress hairline */}
            <View
              style={{
                position: "absolute",
                left: 16,
                right: 16,
                bottom: 0,
                height: 2,
                borderRadius: 1,
                backgroundColor: "rgba(255,255,255,0.08)",
                overflow: "hidden",
                pointerEvents: "none",
              }}
            >
              <View
                style={{
                  height: 2,
                  width: "100%",
                  backgroundColor: activeMatugen().primary,
                  transformOrigin: "left center",
                  transform: [{ scaleX: progressRatio() }],
                }}
              />
            </View>
        </View>
      </View>
    </View>
  );
}
