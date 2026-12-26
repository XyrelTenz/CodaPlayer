import {
  Text,
  View,
  createAnimatedValue,
  effect,
  reduceMotion,
  windowSize,
} from "nsh";
import { EASE_OUT_EXPO, createPresence } from "../../core/motion";
import {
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

  const pillWidth = () => {
    const w = winW();
    if (isBottomDocked()) return Math.max(280, Math.min(440, w - 24));
    if (isCompactTop()) return Math.max(232, Math.min(300, w - 210));
    if (isMediumTop()) return 340;
    return 416;
  };

  const pillHeight = () => (isBottomDocked() ? 52 : 44);
  const containerTop = () => (isBottomDocked() ? winH() - pillHeight() - 14 : 12);
  const containerLeft = () => Math.round((winW() - pillWidth()) / 2);

  const pillPresence = createPresence(() => !nowPlayingOpen(), {
    enterDuration: 150,
    exitDuration: 20,
  });

  const trackPulse = createAnimatedValue(1);
  let lastTrack = currentTrackId();
  effect(() => {
    const id = currentTrackId();
    if (id !== lastTrack) {
      lastTrack = id;
      if (reduceMotion()) {
        trackPulse.set(1);
        return;
      }
      trackPulse.set(0.96);
      trackPulse.timing(1, { duration: 200, easing: EASE_OUT_EXPO });
    }
  });

  const updatePillRect = (x: number, y: number, width: number, height: number) => {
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
    updatePillRect(containerLeft(), containerTop(), pillWidth(), pillHeight());
  });

  const progressRatio = () => {
    const d = duration();
    if (!Number.isFinite(d) || d <= 0) return 0;
    return Math.max(0, Math.min(1, currentTime() / d));
  };

  return (
    <If when={pillPresence.mounted()}>
      <View
        testID="mini-player-container"
        style={{
          position: "absolute",
          top: containerTop(),
          left: containerLeft(),
          width: pillWidth(),
          height: pillHeight(),
          zIndex: 70,
          opacity: pillPresence.progress,
          pointerEvents: pillPresence.interactive() ? "auto" : "none",
        }}
      >
        <View
          style={{
            width: "100%",
            height: "100%",
            transform: [{ scale: trackPulse }],
          }}
        >
          <View
            testID="mini-player"
            onLayout={(e) => {
              const r = e.bounds;
              updatePillRect(
                containerLeft() + r.origin.x,
                containerTop() + r.origin.y,
                r.size.width,
                r.size.height,
              );
            }}
            style={{
              width: "100%",
              height: "100%",
              borderRadius: pillHeight() / 2,
              backgroundColor: "rgba(22, 22, 24, 0.88)",
              backdropFilter: "blur(8px)",
              borderWidth: 1,
              borderColor: "rgba(255, 255, 255, 0.10)",
              boxShadow: "0 8px 20px rgba(0, 0, 0, 0.45)",
              paddingLeft: 6,
              paddingRight: isCompactTop() ? 8 : 12,
              flexDirection: "row",
              alignItems: "center",
              gap: isCompactTop() ? 6 : 8,
              overflow: "hidden",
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
                  backgroundColor: "rgba(255,255,255,0.78)",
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
