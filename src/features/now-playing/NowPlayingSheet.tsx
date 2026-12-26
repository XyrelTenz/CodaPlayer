import {
  Scroll,
  Text,
  View,
  cleanup,
  createAnimatedValue,
  effect,
  reduceMotion,
  signal,
  windowSize,
} from "nsh";
import { Slider } from "nsh/base";
import { currentWindow } from "nsh/desktop";
import {
  EASE_IN_EXIT,
  EASE_OUT_EXPO,
  SPRING_SNAPPY,
  createKeyedEntrance,
  createPresence,
} from "../../core/motion";
import {
  currentTime,
  currentTrack,
  cycleRepeatMode,
  duration,
  isLiked,
  isPlaying,
  miniPlayerRect,
  moreMenuOpen,
  muted,
  nowPlayingOpen,
  nowPlayingPanel,
  playTrack,
  playingNextTracks,
  repeatMode,
  seekTo,
  setVolume,
  settings,
  shuffle,
  skipNext,
  skipPrev,
  toggleLike,
  toggleMute,
  togglePlayPause,
  toggleShuffle,
  volume,
  volumePopoverOpen,
} from "../../core/state";
import { formatTime } from "../../core/utils/format";
import { AlbumArt } from "../../shared/components/AlbumArt";
import { Icon } from "../../shared/components/Icons";
import { MoreActionsMenu } from "./MoreActionsMenu";

type MorphStage = "pill" | "circle-pill" | "open";

// True stadium-pill inset() shapes — straight top/bottom edges, perfect semicircular caps.
// Never distorts into an oval pancake.
function computeMorphClip(
  stage: MorphStage,
  winW: number,
  winH: number,
  rect: { x: number; y: number; width: number; height: number } | null,
): string {
  const safeW = Math.max(320, Math.round(winW || 1280));
  const safeH = Math.max(320, Math.round(winH || 760));

  if (stage === "open") return "inset(0px 0px 0px 0px round 0px)";

  if (stage === "circle-pill") {
    const capH = Math.round(Math.min(safeH * 0.5, 380));
    const capW = Math.round(
      Math.min(safeW * 0.88, Math.max(Math.min(460, safeW * 0.88), safeW * 0.56)),
    );
    const isBottomOrigin = rect ? rect.y > safeH * 0.5 : false;
    const dropOffset = Math.round(Math.min(132, Math.max(84, safeH * 0.16)));
    const top = isBottomOrigin
      ? Math.max(24, safeH - capH - Math.round(Math.min(120, Math.max(84, safeH * 0.14))))
      : Math.min(dropOffset, Math.max(24, safeH - capH - 24));
    const bottom = Math.max(0, safeH - top - capH);
    const side = Math.max(0, Math.round((safeW - capW) / 2));
    const radius = Math.round(Math.min(capW, capH) / 2);
    return `inset(${top}px ${side}px ${bottom}px ${side}px round ${radius}px)`;
  }

  const pillW = rect ? Math.round(rect.width) : 416;
  const pillH = rect ? Math.round(rect.height) : 44;
  const pillY = rect ? Math.round(rect.y) : 12;
  const pillX = rect ? Math.round(rect.x) : Math.round((safeW - pillW) / 2);
  const right = Math.max(0, safeW - (pillX + pillW));
  const bottom = Math.max(0, safeH - (pillY + pillH));
  return `inset(${pillY}px ${right}px ${bottom}px ${pillX}px round ${Math.round(pillH / 2)}px)`;
}

// High-velocity end -> high-velocity start eliminates the dead stop between Beat 1 & Beat 2
const BEAT1_ACCEL = "cubic-bezier(0.36, 0, 0.82, 0.78)" as const;
const BEAT2_SETTLE = "cubic-bezier(0.18, 0.92, 0.26, 1)" as const;

function LyricsPane(props: { stacked: boolean }) {
  const track = () => currentTrack();
  const lines = () => (settings().moduleLyrics ? track().lyrics ?? [] : []);

  const activeIdx = () => {
    const list = lines();
    if (list.length === 0) return -1;
    const t = currentTime();
    let idx = 0;
    for (let i = 0; i < list.length; i++) {
      if (t >= list[i].time) idx = i;
    }
    return idx;
  };

  return (
    <If
      when={lines().length > 0}
      else={
        <View
          testID="lyrics-empty"
          style={{
            flex: 1,
            alignItems: "center",
            justifyContent: props.stacked ? "center" : "flex-start",
            paddingTop: props.stacked ? 12 : 138,
            paddingHorizontal: 24,
          }}
        >
          <Text
            style={{
              color: "rgba(255,255,255,0.72)",
              fontSize: props.stacked ? 20 : 28,
              fontWeight: "600",
              textAlign: "center",
              letterSpacing: -0.4,
            }}
          >
            Pick a song to see its lyrics here.
          </Text>
        </View>
      }
    >
      <Scroll
        testID="lyrics-list"
        style={{ flex: 1 }}
        contentStyle={{ paddingTop: props.stacked ? 12 : 96, paddingBottom: 36, paddingRight: 16, gap: 18 }}
      >
        <Each of={lines()} key={(l) => `${l.time}-${l.text}`}>
          {(line, idx) => {
            const active = () => idx() === activeIdx();
            const past = () => idx() < activeIdx();
            return (
              <View
                role="button"
                onPress={() => seekTo(line().time)}
                style={{
                  flexDirection: "row",
                  alignItems: "baseline",
                  gap: 12,
                  cursor: "pointer",
                  transform: [{ translateX: active() ? 6 : 0 }],
                  transitionProperty: "transform",
                  transitionDuration: "220ms",
                }}
              >
                <If when={settings().showTimestamps}>
                  <Text
                    style={{
                      color: active()
                        ? "rgba(255,255,255,0.72)"
                        : "rgba(255,255,255,0.28)",
                      fontSize: 11,
                      width: 34,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {formatTime(line().time)}
                  </Text>
                </If>
                <Text
                  style={{
                    flex: 1,
                    color: active()
                      ? "#ffffff"
                      : past()
                        ? "rgba(255,255,255,0.52)"
                        : "rgba(255,255,255,0.34)",
                    fontSize: active() ? (props.stacked ? 21 : 26) : props.stacked ? 17 : 20,
                    fontWeight: active() ? "700" : "500",
                    lineHeight: active() ? 33 : 27,
                    letterSpacing: -0.3,
                    textShadow:
                      active() && settings().lyricsBloom
                        ? "0 0 22px rgba(255,255,255,0.42)"
                        : "none",
                  }}
                >
                  {line().text}
                </Text>
              </View>
            );
          }}
        </Each>
      </Scroll>
    </If>
  );
}

function QueuePane(props: { stacked: boolean }) {
  const cur = () => currentTrack();

  return (
    <View
      testID="queue-pane"
      style={{
        flex: 1,
        paddingTop: props.stacked ? 6 : 112,
        paddingRight: props.stacked ? 0 : 12,
        gap: 14,
      }}
    >
      {/* Now playing glass card (Screenshot 4) */}
      <View style={{ gap: 8 }}>
        <Text style={{ color: "#ffffff", fontSize: 14.5, fontWeight: "700" }}>
          Now playing
        </Text>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            padding: 8,
            borderRadius: 12,
            backgroundColor: "rgba(255,255,255,0.10)",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.06)",
          }}
        >
          <View style={{ position: "relative", width: 38, height: 38 }}>
            <AlbumArt track={cur()} width={38} height={38} borderRadius={8} showWordmark={false} />
            <View
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                borderRadius: 8,
                backgroundColor: "rgba(0,0,0,0.42)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name="volume" size={14} color="#ffffff" />
            </View>
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
            <Text style={{ color: "#ffffff", fontSize: 12.5, fontWeight: "600", numberOfLines: 1 }}>
              {cur().title}
            </Text>
            <Text style={{ color: "rgba(255,255,255,0.62)", fontSize: 11, numberOfLines: 1 }}>
              {cur().artist}
            </Text>
          </View>
        </View>
      </View>

      {/* Playing next header with Shuffle/Repeat circles */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ color: "#ffffff", fontSize: 14.5, fontWeight: "700" }}>
          Playing next
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View
            role="button"
            accessibilityLabel="Shuffle queue"
            onPress={() => toggleShuffle()}
            style={{
              width: 28,
              height: 28,
              borderRadius: 14,
              backgroundColor: shuffle() ? "#ffffff" : "rgba(255,255,255,0.12)",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
            hoverStyle={{ opacity: 0.9 }}
            activeStyle={{ scale: 0.92 }}
          >
            <Icon name="shuffle" size={13} color={shuffle() ? "#000000" : "#ffffff"} />
          </View>
          <View
            role="button"
            accessibilityLabel="Repeat queue"
            onPress={() => cycleRepeatMode()}
            style={{
              width: 28,
              height: 28,
              borderRadius: 14,
              backgroundColor: repeatMode() !== "off" ? "#ffffff" : "rgba(255,255,255,0.12)",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
            hoverStyle={{ opacity: 0.9 }}
            activeStyle={{ scale: 0.92 }}
          >
            <Icon
              name={repeatMode() === "one" ? "repeat-one" : "repeat"}
              size={13}
              color={repeatMode() !== "off" ? "#000000" : "#ffffff"}
            />
          </View>
        </View>
      </View>

      <Scroll style={{ flex: 1 }} contentStyle={{ gap: 2, paddingBottom: 24 }}>
        <Each of={playingNextTracks()} key={(t) => t.id}>
          {(track) => (
            <View
              testID={`queue-item-${track().id}`}
              role="button"
              onPress={() => playTrack(track().id)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 11,
                paddingVertical: 5,
                paddingHorizontal: 6,
                borderRadius: 10,
                cursor: "pointer",
              }}
              hoverStyle={{ backgroundColor: "rgba(255,255,255,0.08)" }}
            >
              <AlbumArt
                track={track()}
                width={34}
                height={34}
                borderRadius={6}
                showWordmark={false}
              />
              <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                <Text style={{ color: "#f4f4f5", fontSize: 12.5, fontWeight: "600", numberOfLines: 1 }}>
                  {track().title}
                </Text>
                <Text style={{ color: "rgba(255,255,255,0.55)", fontSize: 11, numberOfLines: 1 }}>
                  {track().artist}
                </Text>
              </View>
            </View>
          )}
        </Each>
      </Scroll>
    </View>
  );
}

export function NowPlayingSheet() {
  const win = currentWindow();
  const isFullscreen = signal(false);
  const track = () => currentTrack();

  const winW = () => windowSize().width || 1280;
  const winH = () => windowSize().height || 760;
  const isStacked = () => winW() < 820;

  // Velocity-matched true stadium-pill clipPath morph.
  // Artwork + ambient backdrop live INSIDE the pill from frame 1 (never an empty blob).
  // Beat 1 accelerates downward into the dropped stadium-pill; Beat 2 catches that
  // exact momentum and glides seamlessly edge-to-edge with zero stop.
  const mounted = signal(false);
  const morphStage = signal<MorphStage>("pill");
  const morphDuration = signal(150);
  const morphEasing = signal<
    "linear" | "ease" | "ease-in" | "ease-out" | "ease-in-out" | `cubic-bezier(${string})`
  >(BEAT1_ACCEL);
  const uiAnim = createAnimatedValue(0);

  let runId = 0;
  const timers: number[] = [];
  const clearTimers = () => {
    while (timers.length > 0) {
      const id = timers.pop();
      if (id !== undefined) clearTimeout(id);
    }
  };
  cleanup(clearTimers);

  const schedule = (fn: () => void, ms: number, expected: number) => {
    timers.push(
      setTimeout(() => {
        if (expected === runId) fn();
      }, ms),
    );
  };

  effect(() => {
    const open = nowPlayingOpen();
    clearTimers();
    const myRun = ++runId;

    if (open) {
      if (reduceMotion()) {
        mounted.set(true);
        morphStage.set("open");
        morphDuration.set(0);
        uiAnim.set(1);
        return;
      }

      const wasMounted = mounted();
      mounted.set(true);
      if (!wasMounted) {
        morphDuration.set(0);
        morphStage.set("pill");
        uiAnim.set(0);
      }

      // Beat 1 (16 -> 166ms): drop down & bloom smoothly while accelerating
      schedule(() => {
        morphEasing.set(BEAT1_ACCEL);
        morphDuration.set(150);
        morphStage.set("circle-pill");
      }, 16, myRun);

      // Reveal inner controls/lyrics once the pill opens up wide
      schedule(() => {
        uiAnim.timing(1, { duration: 280, easing: EASE_OUT_EXPO });
      }, 120, myRun);

      // Beat 2 (166 -> 486ms): catch Beat 1's outward velocity seamlessly to fullscreen
      schedule(() => {
        morphEasing.set(BEAT2_SETTLE);
        morphDuration.set(320);
        morphStage.set("open");
      }, 166, myRun);
      return;
    }

    if (!mounted()) return;
    if (reduceMotion()) {
      morphStage.set("pill");
      uiAnim.set(0);
      mounted.set(false);
      return;
    }

    uiAnim.timing(0, { duration: 120, easing: EASE_IN_EXIT });
    morphEasing.set(BEAT1_ACCEL);
    morphDuration.set(150);
    morphStage.set("circle-pill");

    schedule(() => {
      morphEasing.set(BEAT2_SETTLE);
      morphDuration.set(220);
      morphStage.set("pill");
    }, 150, myRun);

    schedule(() => {
      if (!nowPlayingOpen()) mounted.set(false);
    }, 375, myRun);
  });

  const panelAnim = createKeyedEntrance(nowPlayingPanel, 200);
  const morePresence = createPresence(() => nowPlayingOpen() && moreMenuOpen(), {
    useSpring: true,
    spring: SPRING_SNAPPY,
    exitDuration: 140,
  });
  const volumePresence = createPresence(() => nowPlayingOpen() && volumePopoverOpen(), {
    useSpring: true,
    spring: SPRING_SNAPPY,
    exitDuration: 130,
  });

  const ambientBg = () => {
    const [c1, c2, c3] = track().accentColors;
    if (!settings().ambientBackdrop) return "#121318";
    return `radial-gradient(ellipse at 28% 12%, ${c1}99 0%, ${c3}cc 38%, ${c2} 76%, #181c26 100%)`;
  };

  const shellTint = () => {
    if (!settings().ambientBackdrop) return "#14151a";
    return track().accentColors[2];
  };

  return (
    <If when={mounted()}>
      <View
        testID="now-playing-view"
        onPress={() => {
          if (moreMenuOpen()) moreMenuOpen.set(false);
          if (volumePopoverOpen()) volumePopoverOpen.set(false);
        }}
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          zIndex: 55,
          overflow: "hidden",
          backgroundImage: ambientBg(),
          backgroundColor: shellTint(),
          pointerEvents: nowPlayingOpen() ? "auto" : "none",
          clipPath: computeMorphClip(morphStage(), winW(), winH(), miniPlayerRect()),
          transitionProperty: "clip-path",
          transitionDuration: morphDuration(),
          transitionTimingFunction: morphEasing(),
        }}
      >
        {/* Subtle liquid-glass top rim gleam inside the pill */}
        <View
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 80,
            backgroundImage:
              "linear-gradient(to bottom, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0) 100%)",
            pointerEvents: "none",
            zIndex: 60,
          }}
        />

        {/* Soft-feathered full-bleed artwork stays visible right inside the expanding pill from frame 1 */}
        <If when={!isStacked()}>
          <View
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              bottom: 0,
              width: "52%",
              overflow: "hidden",
              pointerEvents: "none",
            }}
          >
            <AlbumArt
              track={track()}
              flexFill
              borderRadius={0}
              showWordmark={true}
            />
            <View
              style={{
                position: "absolute",
                top: 0,
                right: 0,
                bottom: 0,
                width: "46%",
                backgroundImage: `linear-gradient(to right, rgba(24,28,38,0) 0%, ${shellTint()}b8 58%, ${shellTint()} 100%)`,
              }}
            />
            <View
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                bottom: 0,
                height: "42%",
                backgroundImage:
                  "linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(20,24,32,0.58) 55%, rgba(20,24,32,0.84) 100%)",
              }}
            />
          </View>
        </If>

        {/* Inner controls, metadata & lyrics/queue glide in softly as the pill opens wide */}
        <View
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            opacity: uiAnim,
            transform: [
              {
                translateY: uiAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [14, 0],
                }),
              },
            ],
          }}
        >
            {/* Top-left Close + Expand white circle (Screenshots 3 & 4) */}
            <View
              style={{
                position: "absolute",
                top: 16,
                left: 16,
                zIndex: 64,
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
              }}
            >
          <View
            testID="np-close"
            role="button"
            accessibilityLabel="Close Now Playing"
            onPress={() => {
              moreMenuOpen.set(false);
              volumePopoverOpen.set(false);
              nowPlayingOpen.set(false);
            }}
            style={{
              width: 30,
              height: 30,
              borderRadius: 15,
              backgroundColor: "rgba(255,255,255,0.22)",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
            hoverStyle={{ backgroundColor: "rgba(255,255,255,0.34)" }}
            activeStyle={{ scale: 0.92 }}
          >
            <Icon name="close" size={13} color="#ffffff" />
          </View>
          <View
            testID="np-fullscreen"
            role="button"
            accessibilityLabel="Toggle fullscreen"
            onPress={() => {
              const next = !isFullscreen();
              isFullscreen.set(next);
              try {
                win.setMode(next ? "fullScreen" : "normal");
              } catch {
                // ignore off-desktop
              }
            }}
            style={{
              width: 30,
              height: 30,
              borderRadius: 15,
              backgroundColor: "#ffffff",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
            hoverStyle={{ opacity: 0.92 }}
            activeStyle={{ scale: 0.92 }}
          >
            <Icon
              name={isFullscreen() ? "shrink" : "expand"}
              size={13}
              color="#111113"
            />
          </View>
        </View>

        {/* Main Split (Desktop >=820) vs Stacked (<820) */}
        <If
          when={!isStacked()}
          else={
            <View style={{ flex: 1, paddingBottom: 62 }}>
              {/* Top-feathered artwork for compact/tablet (no offscreen maskImage) */}
              <View
                style={{
                  position: "relative",
                  height: 220,
                  width: "100%",
                  overflow: "hidden",
                }}
              >
                <AlbumArt track={track()} flexFill borderRadius={0} showWordmark={false} />
                <View
                  style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    bottom: 0,
                    height: "52%",
                    backgroundImage: `linear-gradient(to bottom, rgba(24,28,38,0) 0%, ${shellTint()}d9 68%, ${shellTint()} 100%)`,
                  }}
                />
              </View>

              <View style={{ paddingHorizontal: 20, gap: 10 }}>
                <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
                  <Text
                    testID="np-title"
                    style={{
                      color: "#ffffff",
                      fontSize: 22,
                      fontWeight: "700",
                      letterSpacing: -0.5,
                    }}
                  >
                    {track().title}
                  </Text>
                  <Text style={{ color: "rgba(255,255,255,0.72)", fontSize: 12.5 }}>
                    {track().album} - {track().artist}
                  </Text>
                </View>

                <View style={{ gap: 2 }}>
                  <Slider
                    value={currentTime()}
                    min={0}
                    max={Math.max(1, duration())}
                    step={0.5}
                    accessibilityLabel="Playback progress"
                    onChange={(e) => {
                      const val = Array.isArray(e.value) ? e.value[0] : e.value;
                      seekTo(val);
                    }}
                    trackClass="h-5 justify-center cursor-pointer"
                    indicatorClass="h-[3px] rounded-full bg-white/30"
                    rangeClass="rounded-full bg-white"
                    thumbClass="w-3 h-3 rounded-full bg-white"
                  />
                  <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <Text style={{ color: "rgba(255,255,255,0.72)", fontSize: 10.5, fontVariant: ["tabular-nums"] }}>
                      {formatTime(currentTime())}
                    </Text>
                    <Text style={{ color: "rgba(255,255,255,0.72)", fontSize: 10.5, fontVariant: ["tabular-nums"] }}>
                      {formatTime(duration())}
                    </Text>
                  </View>
                </View>

                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 18 }}>
                  <View role="button" onPress={() => toggleShuffle()} style={{ cursor: "pointer" }}>
                    <Icon name="shuffle" size={16} color={shuffle() ? "#ffffff" : "rgba(255,255,255,0.55)"} />
                  </View>
                  <View role="button" onPress={() => skipPrev()} style={{ cursor: "pointer" }}>
                    <Icon name="skip-back" size={22} color="#ffffff" />
                  </View>
                  <View
                    testID="np-play-pause"
                    role="button"
                    accessibilityLabel={isPlaying() ? "Pause" : "Play"}
                    onPress={() => togglePlayPause()}
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 22,
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: "pointer",
                    }}
                    activeStyle={{ scale: 0.92 }}
                  >
                    <Icon name={isPlaying() ? "pause" : "play"} size={24} color="#ffffff" />
                  </View>
                  <View role="button" onPress={() => skipNext()} style={{ cursor: "pointer" }}>
                    <Icon name="skip-forward" size={22} color="#ffffff" />
                  </View>
                  <View role="button" onPress={() => cycleRepeatMode()} style={{ cursor: "pointer" }}>
                    <Icon
                      name={repeatMode() === "one" ? "repeat-one" : "repeat"}
                      size={16}
                      color={repeatMode() !== "off" ? "#ffffff" : "rgba(255,255,255,0.55)"}
                    />
                  </View>
                </View>
              </View>

              <View
                style={{
                  flex: 1,
                  paddingHorizontal: 18,
                  marginTop: 8,
                  opacity: panelAnim,
                }}
              >
                <If when={nowPlayingPanel() === "lyrics"} else={<QueuePane stacked={true} />}>
                  <LyricsPane stacked={true} />
                </If>
              </View>

              {/* Horizontal bottom utility bar */}
              <View
                style={{
                  position: "absolute",
                  left: 16,
                  right: 16,
                  bottom: 14,
                  height: 38,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "flex-end",
                  gap: 8,
                }}
              >
                <View
                  role="button"
                  accessibilityLabel="Like track"
                  onPress={() => toggleLike(track().id)}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 16,
                    backgroundColor: "rgba(255,255,255,0.14)",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                  }}
                >
                  <Icon
                    name={isLiked(track().id) ? "heart-filled" : "heart"}
                    size={15}
                    color={isLiked(track().id) ? "#f43f5e" : "#ffffff"}
                  />
                </View>
                <View
                  testID="np-volume-btn"
                  role="button"
                  accessibilityLabel="Volume"
                  onPress={() => {
                    moreMenuOpen.set(false);
                    volumePopoverOpen.update((v) => !v);
                  }}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 16,
                    backgroundColor: volumePopoverOpen() ? "#ffffff" : "rgba(255,255,255,0.14)",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                  }}
                >
                  <Icon
                    name={muted() || volume() === 0 ? "volume-muted" : "volume"}
                    size={15}
                    color={volumePopoverOpen() ? "#111113" : "#ffffff"}
                  />
                </View>
                <View
                  testID="np-lyrics-btn"
                  role="button"
                  accessibilityLabel="Lyrics"
                  onPress={() => nowPlayingPanel.set("lyrics")}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 16,
                    backgroundColor:
                      nowPlayingPanel() === "lyrics" ? "#ffffff" : "rgba(255,255,255,0.14)",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                  }}
                >
                  <Icon
                    name="lyrics"
                    size={15}
                    color={nowPlayingPanel() === "lyrics" ? "#111113" : "#ffffff"}
                  />
                </View>
                <View
                  testID="np-more-btn"
                  role="button"
                  accessibilityLabel="More options"
                  onPress={() => {
                    volumePopoverOpen.set(false);
                    moreMenuOpen.update((v) => !v);
                  }}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 16,
                    backgroundColor: moreMenuOpen() ? "#ffffff" : "rgba(255,255,255,0.14)",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                  }}
                >
                  <Icon name="more" size={15} color={moreMenuOpen() ? "#111113" : "#ffffff"} />
                </View>
                <View
                  testID="np-queue-btn"
                  role="button"
                  accessibilityLabel="Queue"
                  onPress={() => nowPlayingPanel.set("queue")}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 16,
                    backgroundColor:
                      nowPlayingPanel() === "queue" ? "#ffffff" : "rgba(255,255,255,0.14)",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                  }}
                >
                  <Icon
                    name="queue"
                    size={15}
                    color={nowPlayingPanel() === "queue" ? "#111113" : "#ffffff"}
                  />
                </View>
              </View>
            </View>
          }
        >
          {/* Desktop Split View matching Screenshots 3 & 4 */}
          <View style={{ flex: 1, flexDirection: "row" }}>
            {/* Left half: bottom metadata, scrubbable Slider, centered 5-button transport */}
            <View
              style={{
                width: "48%",
                justifyContent: "flex-end",
                paddingLeft: 64,
                paddingRight: 28,
                paddingBottom: 44,
                gap: 12,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
                <Text
                  testID="np-title"
                  style={{
                    color: "#ffffff",
                    fontSize: 30,
                    fontWeight: "700",
                    letterSpacing: -0.7,
                  }}
                >
                  {track().title}
                </Text>
                <Text style={{ color: "rgba(255,255,255,0.78)", fontSize: 12.5 }}>
                  {track().album} - {track().artist}
                </Text>
              </View>

              {/* Thin scrubbable progress slider */}
              <View style={{ gap: 2 }}>
                <Slider
                  value={currentTime()}
                  min={0}
                  max={Math.max(1, duration())}
                  step={0.5}
                  accessibilityLabel="Playback progress"
                  onChange={(e) => {
                    const val = Array.isArray(e.value) ? e.value[0] : e.value;
                    seekTo(val);
                  }}
                  trackClass="h-4 justify-center cursor-pointer"
                  indicatorClass="h-[3px] rounded-full bg-white/30"
                  rangeClass="rounded-full bg-white"
                  thumbClass="w-2.5 h-2.5 rounded-full bg-white"
                />
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Text
                    style={{
                      color: "rgba(255,255,255,0.78)",
                      fontSize: 10.5,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {formatTime(currentTime())}
                  </Text>
                  <Text
                    style={{
                      color: "rgba(255,255,255,0.78)",
                      fontSize: 10.5,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {formatTime(duration())}
                  </Text>
                </View>
              </View>

              {/* Centered 5-button transport */}
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 22,
                  marginTop: 4,
                }}
              >
                <View
                  role="button"
                  accessibilityLabel="Shuffle"
                  onPress={() => toggleShuffle()}
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 15,
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                  }}
                  hoverStyle={{ backgroundColor: "rgba(255,255,255,0.12)" }}
                >
                  <Icon
                    name="shuffle"
                    size={15}
                    color={shuffle() ? "#ffffff" : "rgba(255,255,255,0.58)"}
                  />
                </View>
                <View
                  role="button"
                  accessibilityLabel="Previous track"
                  onPress={() => skipPrev()}
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 17,
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                  }}
                  hoverStyle={{ backgroundColor: "rgba(255,255,255,0.12)" }}
                  activeStyle={{ scale: 0.92 }}
                >
                  <Icon name="skip-back" size={20} color="#ffffff" />
                </View>
                <View
                  testID="np-play-pause"
                  role="button"
                  accessibilityLabel={isPlaying() ? "Pause" : "Play"}
                  onPress={() => togglePlayPause()}
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 22,
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                  }}
                  hoverStyle={{ backgroundColor: "rgba(255,255,255,0.12)" }}
                  activeStyle={{ scale: 0.92 }}
                >
                  <Icon name={isPlaying() ? "pause" : "play"} size={24} color="#ffffff" />
                </View>
                <View
                  role="button"
                  accessibilityLabel="Next track"
                  onPress={() => skipNext()}
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 17,
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                  }}
                  hoverStyle={{ backgroundColor: "rgba(255,255,255,0.12)" }}
                  activeStyle={{ scale: 0.92 }}
                >
                  <Icon name="skip-forward" size={20} color="#ffffff" />
                </View>
                <View
                  role="button"
                  accessibilityLabel="Repeat"
                  onPress={() => cycleRepeatMode()}
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 15,
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                  }}
                  hoverStyle={{ backgroundColor: "rgba(255,255,255,0.12)" }}
                >
                  <Icon
                    name={repeatMode() === "one" ? "repeat-one" : "repeat"}
                    size={15}
                    color={repeatMode() !== "off" ? "#ffffff" : "rgba(255,255,255,0.58)"}
                  />
                </View>
              </View>
            </View>

            {/* Right half: Lyrics / Queue */}
            <View
              style={{
                flex: 1,
                paddingLeft: 18,
                paddingRight: 78,
              }}
            >
              <View style={{ flex: 1, opacity: panelAnim }}>
                <If when={nowPlayingPanel() === "lyrics"} else={<QueuePane stacked={false} />}>
                  <LyricsPane stacked={false} />
                </If>
              </View>
            </View>

            {/* Bottom-right vertical icon stack (Screenshots 3 & 4) */}
            <View
              style={{
                position: "absolute",
                right: 16,
                bottom: 20,
                alignItems: "flex-end",
                gap: 8,
                zIndex: 65,
              }}
            >
              <View
                role="button"
                accessibilityLabel={isLiked(track().id) ? "Unlike track" : "Like track"}
                onPress={() => toggleLike(track().id)}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 15,
                  backgroundColor: "rgba(255,255,255,0.14)",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                }}
                hoverStyle={{ backgroundColor: "rgba(255,255,255,0.24)" }}
                activeStyle={{ scale: 0.92 }}
              >
                <Icon
                  name={isLiked(track().id) ? "heart-filled" : "heart"}
                  size={13.5}
                  color={isLiked(track().id) ? "#f43f5e" : "#ffffff"}
                />
              </View>
              <View
                testID="np-volume-btn"
                role="button"
                accessibilityLabel="Volume"
                onPress={() => {
                  moreMenuOpen.set(false);
                  volumePopoverOpen.update((v) => !v);
                }}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 15,
                  backgroundColor: volumePopoverOpen() ? "#ffffff" : "rgba(255,255,255,0.14)",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                }}
                hoverStyle={{ opacity: 0.9 }}
                activeStyle={{ scale: 0.92 }}
              >
                <Icon
                  name={muted() || volume() === 0 ? "volume-muted" : "volume"}
                  size={14}
                  color={volumePopoverOpen() ? "#111113" : "#ffffff"}
                />
              </View>
              <View
                testID="np-lyrics-btn"
                role="button"
                accessibilityLabel="Lyrics"
                onPress={() => nowPlayingPanel.set("lyrics")}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 15,
                  backgroundColor:
                    nowPlayingPanel() === "lyrics" ? "#ffffff" : "rgba(255,255,255,0.14)",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                }}
                hoverStyle={{ opacity: 0.9 }}
                activeStyle={{ scale: 0.92 }}
              >
                <Icon
                  name="lyrics"
                  size={14}
                  color={nowPlayingPanel() === "lyrics" ? "#111113" : "#ffffff"}
                />
              </View>
              <View
                testID="np-more-btn"
                role="button"
                accessibilityLabel="More options"
                onPress={() => {
                  volumePopoverOpen.set(false);
                  moreMenuOpen.update((v) => !v);
                }}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 15,
                  backgroundColor: moreMenuOpen() ? "#ffffff" : "rgba(255,255,255,0.14)",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                }}
                hoverStyle={{ opacity: 0.9 }}
                activeStyle={{ scale: 0.92 }}
              >
                <Icon name="more" size={14} color={moreMenuOpen() ? "#111113" : "#ffffff"} />
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Text style={{ color: "rgba(255,255,255,0.78)", fontSize: 11.5, fontWeight: "600" }}>
                  Queue
                </Text>
                <View
                  testID="np-queue-btn"
                  role="button"
                  accessibilityLabel="Queue"
                  onPress={() => nowPlayingPanel.set("queue")}
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 15,
                    backgroundColor:
                      nowPlayingPanel() === "queue" ? "#ffffff" : "rgba(255,255,255,0.14)",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                  }}
                  hoverStyle={{ opacity: 0.9 }}
                  activeStyle={{ scale: 0.92 }}
                >
                  <Icon
                    name="queue"
                    size={14}
                    color={nowPlayingPanel() === "queue" ? "#111113" : "#ffffff"}
                  />
                </View>
              </View>
            </View>
          </View>
        </If>

        {/* Volume popover */}
        <If when={volumePresence.mounted()}>
          <View
            onPress={() => {}}
            style={{
              position: "absolute",
              right: isStacked() ? 16 : 60,
              bottom: isStacked() ? 64 : 132,
              width: 190,
              borderRadius: 16,
              backgroundColor: "rgba(30, 30, 32, 0.94)",
              backdropFilter: "blur(22px)",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.10)",
              paddingHorizontal: 14,
              paddingVertical: 12,
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              zIndex: 76,
              pointerEvents: volumePresence.interactive() ? "auto" : "none",
              opacity: volumePresence.progress,
              transform: [
                {
                  translateY: volumePresence.progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [8, 0],
                  }),
                },
                {
                  scale: volumePresence.progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.94, 1],
                  }),
                },
              ],
            }}
          >
            <View role="button" onPress={() => toggleMute()} style={{ cursor: "pointer" }}>
              <Icon
                name={muted() || volume() === 0 ? "volume-muted" : "volume"}
                size={15}
                color="#ffffff"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Slider
                value={muted() ? 0 : volume()}
                min={0}
                max={1}
                step={0.02}
                accessibilityLabel="Volume level"
                onChange={(e) => {
                  const val = Array.isArray(e.value) ? e.value[0] : e.value;
                  setVolume(val);
                }}
                trackClass="h-5 justify-center cursor-pointer"
                indicatorClass="h-1 rounded-full bg-white/25"
                rangeClass="rounded-full bg-white"
                thumbClass="w-3 h-3 rounded-full bg-white"
              />
            </View>
          </View>
        </If>

        {/* More actions popup (Screenshot 5) */}
        <If when={morePresence.mounted()}>
          <MoreActionsMenu
            stacked={isStacked()}
            progress={morePresence.progress}
            interactive={morePresence.interactive()}
          />
        </If>
        </View>
      </View>
    </If>
  );
}
