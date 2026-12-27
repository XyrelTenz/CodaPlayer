import {
  Animated,
  Easing,
  LayoutAnimation,
  Text,
  View,
  cleanup,
  createAnimatedValue,
  effect,
  reduceMotion,
  signal,
  windowSize,
} from "nsh";
import { EASE_IN_EXIT, EASE_OUT_EXPO } from "../../core/motion";
import {
  activeMatugen,
  currentTime,
  currentTrack,
  currentTrackId,
  cycleRepeatMode,
  duration,
  isPlaying,
  miniPlayerRect,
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

const DROP_EASE = Easing.bezier(0.3, 0.04, 0.22, 1);
const DROPLET_SIZE = 62;

export function FloatingPlayerPill() {
  const winW = () => windowSize().width || 1280;
  const winH = () => windowSize().height || 760;

  // Responsive breakpoint tiers:
  // >= 900: full top-center pill
  // 700–899: trimmed top-center pill
  // 560–699: compact top pill clear of logo & window controls
  // < 560: bottom-docked floating pill
  const isBottomDocked = () => winW() < 560;
  const isCompactTop = () => winW() >= 560 && winW() < 700;
  const isMediumTop = () => winW() >= 700 && winW() < 900;

  const restingWidth = () => {
    const w = winW();
    if (isBottomDocked()) return Math.max(280, Math.min(440, w - 24));
    if (isCompactTop()) return Math.max(232, Math.min(300, w - 210));
    if (isMediumTop()) return 340;
    return 416;
  };

  const restingHeight = () => (isBottomDocked() ? 52 : 44);
  const restingTop = () => (isBottomDocked() ? winH() - restingHeight() - 14 : 12);
  const restingLeft = () => Math.round((winW() - restingWidth()) / 2);

  // When opening Now Playing, the ACTUAL music player container squeezes symmetrically
  // left+right toward exact horizontal center, condenses into a Matugen bead, sharpens
  // into a teardrop, drops to dead center, and hands off seamlessly to the rotating flower.
  const isDroplet = signal(false);
  const isTipped = signal(false);
  const mounted = signal(true);
  const innerOpacity = createAnimatedValue(1);
  const containerOpacity = createAnimatedValue(1);
  const colorProgress = createAnimatedValue(0); // 0 = dark frosted pill, 1 = Matugen tonal color
  const dropY = createAnimatedValue(0);
  const dropletAngle = createAnimatedValue(0); // 0deg = round bead, 45deg / -135deg = teardrop
  const dropletStretch = createAnimatedValue(1);
  const trackPulse = createAnimatedValue(1);

  let runId = 0;
  let activeAnim: { stop(): void } | null = null;
  let tipTimer: number | undefined;
  let lastTrack = currentTrackId();
  let lastOpen = nowPlayingOpen();

  const stopAnim = () => {
    if (tipTimer !== undefined) {
      clearTimeout(tipTimer);
      tipTimer = undefined;
    }
    if (activeAnim) {
      activeAnim.stop();
      activeAnim = null;
    }
  };
  cleanup(stopAnim);

  const currentWidth = () => (isDroplet() ? DROPLET_SIZE : restingWidth());
  const currentHeight = () => (isDroplet() ? DROPLET_SIZE : restingHeight());
  const currentTop = () =>
    isDroplet()
      ? Math.round(restingTop() + (restingHeight() - DROPLET_SIZE) / 2)
      : restingTop();

  const centerOffsetY = () => {
    const pillCy = restingTop() + restingHeight() / 2;
    return winH() / 2 - pillCy;
  };

  const targetTipAngle = () => (isBottomDocked() ? -135 : 45);

  effect(() => {
    const id = currentTrackId();
    if (id !== lastTrack) {
      lastTrack = id;
      if (reduceMotion() || nowPlayingOpen()) {
        trackPulse.set(1);
        return;
      }
      trackPulse.set(0.96);
      trackPulse.timing(1, { duration: 200, easing: EASE_OUT_EXPO });
    }
  });

  const updatePillRect = (x: number, y: number, width: number, height: number) => {
    if (nowPlayingOpen() || isDroplet()) return;
    const prev = miniPlayerRect();
    if (
      prev &&
      Math.abs(prev.x - x) < 1 &&
      Math.abs(prev.y - y) < 1 &&
      Math.abs(prev.width - width) < 1 &&
      Math.abs(prev.height - height) < 1
    ) {
      return;
    }
    miniPlayerRect.set({ x, y, width, height });
  };

  effect(() => {
    updatePillRect(restingLeft(), restingTop(), restingWidth(), restingHeight());
  });

  effect(() => {
    const open = nowPlayingOpen();
    if (open === lastOpen) return;
    lastOpen = open;
    const myRun = ++runId;
    stopAnim();

    if (open) {
      mounted.set(true);
      if (reduceMotion()) {
        containerOpacity.set(0);
        innerOpacity.set(0);
        isDroplet.set(false);
        isTipped.set(false);
        mounted.set(false);
        return;
      }

      // Phase 1 (0 -> 190ms): Squeeze symmetrically LEFT & RIGHT straight into exact center bead
      // (both corners stay circular pill ends until it reaches 62x62!)
      LayoutAnimation.configureNext({
        duration: 190,
        update: {
          type: "bezier",
          bezier: [0.3, 0.04, 0.25, 1],
        },
      });
      isDroplet.set(true);
      isTipped.set(false);
      containerOpacity.set(1);
      dropY.set(0);
      dropletAngle.set(0);
      dropletStretch.set(1);
      colorProgress.set(0);

      // Sharpen into teardrop ONLY after left+right have converged to center bead
      tipTimer = setTimeout(() => {
        tipTimer = undefined;
        if (myRun === runId && nowPlayingOpen()) {
          isTipped.set(true);
        }
      }, 160);

      const openSeq = Animated.parallel([
        // Fade out album/title/controls immediately inside the shrinking pill
        Animated.timing(innerOpacity, { toValue: 0, duration: 90, easing: EASE_IN_EXIT }),
        // Shift container color smoothly into the track's Matugen lyric color
        Animated.timing(colorProgress, { toValue: 1, duration: 190, easing: EASE_OUT_EXPO }),
        // Rotate once converged into a round bead so the tip points straight up/down
        Animated.sequence([
          Animated.delay(150),
          Animated.timing(dropletAngle, { toValue: 1, duration: 130, easing: EASE_OUT_EXPO }),
        ]),
        // Stretch slightly vertically along the drop axis, plump gently on arrival at center
        Animated.sequence([
          Animated.delay(170),
          Animated.timing(dropletStretch, { toValue: 1.15, duration: 150, easing: EASE_OUT_EXPO }),
          Animated.timing(dropletStretch, { toValue: 0.96, duration: 140, easing: EASE_OUT_EXPO }),
        ]),
        // Glide the pill-turned-teardrop straight to dead center
        Animated.sequence([
          Animated.delay(165),
          Animated.timing(dropY, { toValue: centerOffsetY(), duration: 290, easing: DROP_EASE }),
        ]),
        // Hand off seamlessly at dead center directly into the blooming Material flower
        Animated.sequence([
          Animated.delay(430),
          Animated.timing(containerOpacity, { toValue: 0, duration: 75, easing: EASE_IN_EXIT }),
        ]),
      ]);
      activeAnim = openSeq;
      openSeq.start(({ finished }) => {
        if (finished && myRun === runId && nowPlayingOpen()) {
          activeAnim = null;
          mounted.set(false);
        }
      });
      return;
    }

    // Clean close: restore the resting pill immediately and fade it back in (no teardrop replay)
    mounted.set(true);
    isDroplet.set(false);
    isTipped.set(false);
    dropY.set(0);
    dropletAngle.set(0);
    dropletStretch.set(1);
    colorProgress.set(0);

    if (reduceMotion()) {
      containerOpacity.set(1);
      innerOpacity.set(1);
      return;
    }

    containerOpacity.set(0);
    innerOpacity.set(0);
    const closeSeq = Animated.parallel([
      Animated.timing(containerOpacity, { toValue: 1, duration: 200, easing: EASE_OUT_EXPO }),
      Animated.timing(innerOpacity, { toValue: 1, duration: 200, easing: EASE_OUT_EXPO }),
    ]);
    activeAnim = closeSeq;
    closeSeq.start(({ finished }) => {
      if (finished && myRun === runId && !nowPlayingOpen()) {
        activeAnim = null;
      }
    });
  });

  const progressRatio = () => {
    const d = duration();
    if (!Number.isFinite(d) || d <= 0) return 0;
    return Math.max(0, Math.min(1, currentTime() / d));
  };

  return (
    <If when={mounted()}>
      {/* Fixed full-width centered anchor strip: guarantees left & right edges ALWAYS squeeze symmetrically toward center */}
      <View
        testID="mini-player-container"
        style={{
          position: "absolute",
          top: currentTop(),
          left: 0,
          right: 0,
          height: currentHeight(),
          alignItems: "center",
          justifyContent: "center",
          zIndex: 72,
          pointerEvents: "none",
        }}
      >
        <View
          testID="mini-player"
          onLayout={(e) => {
            const r = e.bounds;
            updatePillRect(
              r.origin.x,
              restingTop() + r.origin.y,
              r.size.width,
              r.size.height,
            );
          }}
          style={{
            width: currentWidth(),
            height: currentHeight(),
            opacity: containerOpacity,
            pointerEvents: nowPlayingOpen() ? "none" : "auto",
            transformOrigin: "center center",
            transform: [
              { translateY: dropY },
              { scaleY: dropletStretch },
              {
                rotate: dropletAngle.interpolate({
                  inputRange: [0, 1],
                  outputRange: ["0deg", `${targetTipAngle()}deg`],
                }),
              },
              { scale: trackPulse },
            ],
            borderTopLeftRadius: isTipped() ? 6 : currentHeight() / 2,
            borderTopRightRadius: currentHeight() / 2,
            borderBottomRightRadius: currentHeight() / 2,
            borderBottomLeftRadius: currentHeight() / 2,
            backgroundColor: colorProgress.interpolate({
              inputRange: [0, 1],
              outputRange: ["rgba(22, 22, 24, 0.88)", activeMatugen().primary],
            }),
            backdropFilter: isDroplet() ? "none" : "blur(8px)",
            borderWidth: 1,
            borderColor: colorProgress.interpolate({
              inputRange: [0, 1],
              outputRange: ["rgba(255, 255, 255, 0.10)", activeMatugen().primaryLight],
            }),
            boxShadow: "0 8px 24px rgba(0, 0, 0, 0.45)",
            paddingLeft: isDroplet() ? 0 : 6,
            paddingRight: isDroplet() ? 0 : isCompactTop() ? 8 : 12,
            flexDirection: "row",
            alignItems: "center",
            gap: isCompactTop() ? 6 : 8,
            overflow: "hidden",
          }}
        >
          {/* Inner player UI fades out smoothly as the container itself forms the teardrop */}
          <View
            style={{
              flex: 1,
              minWidth: 0,
              height: "100%",
              flexDirection: "row",
              alignItems: "center",
              gap: isCompactTop() ? 6 : 8,
              opacity: innerOpacity,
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
    </If>
  );
}
