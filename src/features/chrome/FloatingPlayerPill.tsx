import {
  Animated,
  PanResponder,
  Text,
  View,
  computed,
  createAnimatedValue,
  effect,
  reduceMotion,
} from "nsh";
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
  openNowPlaying,
  repeatMode,
  shuffle,
  skipNext,
  skipPrev,
  togglePlayPause,
  toggleShuffle,
} from "../../core/state";
import { FROST_BLUR, FROST_SHADOW, frostTint } from "../../shared/glass";
import { AlbumArt } from "../../shared/components/AlbumArt";
import { IconButton } from "../../shared/components/IconButton";
import { NudgePill } from "../now-playing/NudgePill";
import {
  DOCKED_COVER,
  PILL_PADDING,
  coverTravels,
  pillContentOpacity,
  pillGrows,
  openness,
  pillPull,
  pullAway,
  pullBack,
  pullTo,
  release,
  restingOpacity,
  take,
  pillMetrics,
  pillOpacity,
  pillScale,
  pillShown,
  pillSqueezed,
  pillTint,
} from "../now-playing/playerMorph";

const BAR_INSET = 24;
const PULL_STARTS_AT = 6;

export function FloatingPlayerPill() {
  const isBottomDocked = () => pillMetrics().docked;
  const isMediumTop = () => pillMetrics().medium;
  const isCompact = () => pillMetrics().compact;
  const height = () => pillMetrics().height;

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

  const barWidth = () => pillMetrics().width - BAR_INSET * 2;
  /** In whole points of the bar: less cannot be seen, and would be drawn all the same. */
  const played = computed(() => {
    const d = duration();
    if (!Number.isFinite(d) || d <= 0) return 0;
    return Math.round(Math.max(0, Math.min(1, currentTime() / d)) * barWidth());
  });

  // On top of the tab bar it is pulled up into the player, or down to be put away
  let pulls: "up" | "down" | "gone" | null = null;
  const pull = PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, { dx, dy }) =>
      isBottomDocked() &&
      !nowPlayingOpen() &&
      Math.abs(dy) > PULL_STARTS_AT &&
      Math.abs(dy) > Math.abs(dx),
    onPanResponderMove: (_, { dy }) => {
      if (!pulls && dy !== 0) {
        pulls = dy < 0 ? "up" : "down";
        if (pulls === "up") take();
      }
      if (pulls === "up") pullTo(dy);
      else if (pulls === "down" && pullAway(dy)) pulls = "gone";
    },
    onPanResponderRelease: (_, { dy, vy }) => {
      if (pulls === "up") release(dy, vy, false);
      else if (pulls === "down") pullBack();
      pulls = null;
    },
    onPanResponderTerminate: (_, { dy, vy }) => {
      if (pulls === "up") release(dy, vy, true);
      else if (pulls === "down") pullBack();
      pulls = null;
    },
  });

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
        // Its contents ride on the top edge of the player that grows out of it
        transform: isBottomDocked()
          ? [
              {
                translateY: openness.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, -pillMetrics().top],
                }),
              },
              { translateY: pillPull },
            ]
          : undefined,
      }}
    >
      <View
        {...pull.panHandlers}
        testID="mini-player"
        style={{
          width: pillSqueezed() ? height() : pillMetrics().width,
          height: height(),
          opacity: pillOpacity,
          pointerEvents: nowPlayingOpen() ? "none" : "auto",
          transform: [{ scale: pillScale }, { scale: trackPulse }],
          borderRadius: height() / 2,
          // Growing, it is drawn by the player's own backdrop, under its contents
          backgroundColor: pillGrows()
            ? "transparent"
            : pillTint.interpolate({
                inputRange: [0, 1],
                outputRange: [
                  isBottomDocked()
                    ? frostTint(activeMatugen().surfaceContainerHigh)
                    : activeMatugen().surfaceContainerHigh,
                  activeMatugen().primary,
                ],
              }),
          backdropFilter: isBottomDocked() && !pillGrows() ? FROST_BLUR : "none",
          boxShadow: pillGrows()
            ? "none"
            : isBottomDocked()
              ? FROST_SHADOW
              : "0 8px 24px rgba(0, 0, 0, 0.45)",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
      >
        {/* As wide as the resting pill, so squeezing it clips the contents instead of reflowing them */}
        <View
          style={{
            width: pillMetrics().width,
            flexShrink: 0,
            height: "100%",
            paddingLeft: PILL_PADDING,
            paddingRight: 12,
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            opacity: isBottomDocked()
              ? Animated.multiply(pillContentOpacity, restingOpacity)
              : pillContentOpacity,
          }}
        >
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
              <View style={{ opacity: coverTravels() ? 0 : 1 }}>
                <AlbumArt
                  track={currentTrack()}
                  width={isBottomDocked() ? DOCKED_COVER : 36}
                  height={isBottomDocked() ? DOCKED_COVER : 36}
                  borderRadius={isBottomDocked() ? DOCKED_COVER / 2 : 18}
                  showWordmark={false}
                />
              </View>
              <View style={{ flex: 1, minWidth: 0, justifyContent: "center" }}>
                <Text
                  style={{
                    color: activeMatugen().onSurface,
                    fontSize: 13,
                    fontWeight: "600",
                    numberOfLines: 1,
                  }}
                >
                  {currentTrack().title}
                </Text>
                <Text
                  style={{
                    color: activeMatugen().onSurfaceVariant,
                    fontSize: 11.5,
                    numberOfLines: 1,
                  }}
                >
                  {currentTrack().artist}
                </Text>
              </View>
            </View>

            <View style={{ flexDirection: "row", alignItems: "center", gap: 2, flexShrink: 0 }}>
              <If when={!isCompact()}>
                <IconButton
                  testID="mini-prev"
                  icon="skip-back"
                  label="Previous track"
                  height={34}
                  iconSize={16}
                  onPress={() => skipPrev()}
                />
              </If>
              <IconButton
                testID="mini-play-pause"
                icon={isPlaying() ? "pause" : "play"}
                label={isPlaying() ? "Pause" : "Play"}
                tone="filled"
                selected={isPlaying()}
                width={40}
                height={34}
                iconSize={16}
                onPress={() => togglePlayPause()}
              />
              <IconButton
                testID="mini-next"
                icon="skip-forward"
                label="Next track"
                height={34}
                iconSize={16}
                onPress={() => skipNext()}
              />
            </View>

            <If when={!isBottomDocked() && !isCompact()}>
              <View
                style={{
                  width: 1,
                  height: 18,
                  backgroundColor: "rgba(255, 255, 255, 0.14)",
                  flexShrink: 0,
                }}
              />
              <View style={{ flexDirection: "row", alignItems: "center", gap: 2, flexShrink: 0 }}>
                <IconButton
                  testID="mini-shuffle"
                  icon="shuffle"
                  label="Toggle shuffle"
                  height={30}
                  iconSize={14}
                  selected={shuffle()}
                  onPress={() => toggleShuffle()}
                />
                <If when={!isMediumTop()}>
                  <IconButton
                    testID="mini-repeat"
                    icon={repeatMode() === "one" ? "repeat-one" : "repeat"}
                    label="Cycle repeat mode"
                    height={30}
                    iconSize={14}
                    selected={repeatMode() !== "off"}
                    onPress={() => cycleRepeatMode()}
                  />
                </If>
                <IconButton
                  testID="mini-queue"
                  icon="queue"
                  label="Open queue"
                  height={30}
                  iconSize={14}
                  onPress={() => openNowPlaying("queue")}
                />
                <IconButton
                  testID="mini-lyrics"
                  icon="lyrics"
                  label="Open lyrics"
                  height={30}
                  iconSize={14}
                  onPress={() => openNowPlaying("lyrics")}
                />
              </View>
            </If>

            <View
              style={{
                position: "absolute",
                left: BAR_INSET,
                right: BAR_INSET,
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
                  transform: [{ scaleX: played() / barWidth() }],
                }}
              />
            </View>
        </View>
      </View>
      <If when={!nowPlayingOpen()}>
        <View style={{ position: "absolute", top: height(), width: pillMetrics().width }}>
          <NudgePill x={BAR_INSET + played()} y={-1} height={20} />
        </View>
      </If>
    </View>
  );
}
