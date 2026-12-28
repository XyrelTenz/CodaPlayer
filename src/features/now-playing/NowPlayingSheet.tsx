import {
  Animated,
  Easing,
  Scroll,
  Text,
  View,
  computed,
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
  activeMatugen,
  audioStatus,
  currentTime,
  currentTrack,
  cycleRepeatMode,
  duration,
  isLiked,
  isPlaying,
  lyricTime,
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
import { FlowerGraphic } from "./NowPlayingMorphOverlay";

const FLOWER_SIZE = 504;
const FLOWER_START_SCALE = 0.16;
const FLOWER_INNER_RADIUS = FLOWER_SIZE * 0.48 * 0.95 * 0.76;
const FLOWER_START_MS = 435;
const FLOWER_DURATION_MS = 540;
const SHEET_REVEAL_MS = 810;
const BLOOM_EXPAND_EASE = Easing.bezier(0.5, 0.04, 0.28, 1);
const SPIN_EASE = Easing.bezier(0.28, 0.36, 0.46, 1);

const INTERLUDE_SECS = 4.0;
const HANDS_OFF_MS = 3500;

type ScrollHandle = {
  scrollTo(options: { x?: number; y?: number; animated?: boolean }): void;
};

function InterludeDots(props: { progress: number; stacked: boolean }) {
  const dotSize = props.stacked ? 8.5 : 11;
  const p = () => Math.max(0, Math.min(1, props.progress));
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: props.stacked ? 7 : 10,
        paddingVertical: 6,
      }}
    >
      {[0, 1, 2].map((i) => {
        const lit = () => {
          const v = p() * 3 - i;
          return Math.max(0, Math.min(1, v));
        };
        return (
          <View
            style={{
              width: dotSize,
              height: dotSize,
              borderRadius: dotSize / 2,
              backgroundColor: "#f4f2f7",
              opacity: 0.3 + lit() * 0.62,
              transform: [{ scale: 0.94 + lit() * 0.12 }],
              transitionProperty: "opacity, transform",
              transitionDuration: "180ms",
            }}
          />
        );
      })}
    </View>
  );
}

function LyricsPane(props: { stacked: boolean; winW: number; winH: number }) {
  const track = () => currentTrack();
  const lines = () => (settings().moduleLyrics ? (track().lyrics ?? []) : []);
  const isSynced = () => lines().some((l) => l.time >= 0);

  const baseFs = () =>
    props.stacked ? 26 : Math.round(Math.min(54, Math.max(30, props.winW * 0.0305)));
  const topPad = () => (props.stacked ? 30 : Math.round(props.winH * 0.24));
  const lineGap = () => (props.stacked ? 22 : Math.round(baseFs() * 0.72));

  let scrollEl: ScrollHandle | null = null;
  const lineYs = new Map<number, number>();
  let viewportH = props.winH || 680;
  let manualScrollUntil = 0;
  let lastTrackId = track().id;
  let lastAutoIdx = -1;

  const activeIdx = computed(() => {
    if (!isSynced()) return -1;
    const list = lines();
    if (list.length === 0) return -1;
    const t = lyricTime();
    if (t < list[0].time) return -1;
    let idx = 0;
    for (let i = 0; i < list.length; i++) {
      if (t >= list[i].time) idx = i;
    }
    return idx;
  });

  const introInfo = () => {
    if (!isSynced() || activeIdx() >= 0) return null;
    const list = lines();
    if (list.length === 0) return null;
    const firstTime = list[0].time;
    const t = lyricTime();
    if (t >= firstTime) return null;
    const prog = firstTime > 0 ? t / firstTime : 0;
    return { progress: prog };
  };

  const interludeBefore = (idx: number) => {
    const ai = activeIdx();
    if (!isSynced() || idx <= 0 || idx !== ai + 1) return null;
    const list = lines();
    const prev = list[idx - 1];
    const cur = list[idx];
    if (!prev || !cur || prev.time < 0 || cur.time < 0) return null;
    const prevEnd =
      prev.end ??
      (prev.words && prev.words.length > 0
        ? prev.words[prev.words.length - 1].end
        : prev.time + 2.5);
    const gap = cur.time - prevEnd;
    if (gap < INTERLUDE_SECS) return null;
    const t = lyricTime();
    if (t < prevEnd || t >= cur.time) return null;
    return { progress: (t - prevEnd) / gap };
  };

  effect(() => {
    const id = track().id;
    const ai = activeIdx();
    if (id !== lastTrackId) {
      lastTrackId = id;
      lineYs.clear();
      manualScrollUntil = 0;
      lastAutoIdx = -1;
      scrollEl?.scrollTo({ y: 0, animated: false });
      return;
    }
    if (!isSynced() || ai < 0 || ai === lastAutoIdx) return;
    if (Date.now() < manualScrollUntil) return;
    const y = lineYs.get(ai);
    if (y === undefined || !scrollEl) return;
    lastAutoIdx = ai;
    const target = Math.max(0, y - viewportH * 0.3);
    scrollEl.scrollTo({ y: target, animated: true });
  });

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
            paddingTop: props.stacked ? 12 : Math.round(props.winH * 0.32),
            paddingHorizontal: 24,
          }}
        >
          <Text
            style={{
              color: "rgba(255,255,255,0.68)",
              fontSize: props.stacked ? 20 : 30,
              fontWeight: "600",
              textAlign: "center",
              letterSpacing: -0.5,
            }}
          >
            Pick a song to see its lyrics here.
          </Text>
        </View>
      }
    >
      <View
        style={{ flex: 1, position: "relative" }}
        onLayout={(e) => {
          if (e.bounds.size.height > 40) viewportH = e.bounds.size.height;
        }}
      >
        <Scroll
          ref={(el) => {
            scrollEl = el;
          }}
          testID="lyrics-list"
          scrollbar={false}
          onScrollDragStart={() => {
            manualScrollUntil = Date.now() + HANDS_OFF_MS;
          }}
          style={{ flex: 1 }}
          contentStyle={{
            paddingTop: topPad(),
            paddingBottom: props.stacked ? 160 : Math.round(props.winH * 0.45),
            paddingRight: props.stacked ? 8 : 34,
            gap: lineGap(),
          }}
        >
          {/* Only show a quiet note when lyrics are completely unsynced */}
          <If when={!isSynced() && Boolean(track().lyricsSource)}>
            <Text
              style={{
                color: "rgba(255,255,255,0.44)",
                fontSize: 11,
                fontWeight: "600",
                letterSpacing: 0.7,
              }}
            >
              PLAIN LYRICS · UNSYNCED
            </Text>
          </If>

          <If when={Boolean(introInfo())}>
            <InterludeDots progress={introInfo()?.progress ?? 0} stacked={props.stacked} />
          </If>

          <Each of={lines()} key={(l) => `${l.time}-${l.isBacking ? "b" : "m"}-${l.text}`}>
            {(line, idx) => {
              const active = () => isSynced() && idx() === activeIdx();
              const past = () => isSynced() && activeIdx() >= 0 && idx() < activeIdx();
              const backing = () => Boolean(line().isBacking);
              const dist = () => {
                if (!isSynced()) return 0;
                const ai = activeIdx() < 0 ? 0 : activeIdx();
                return Math.abs(idx() - ai);
              };
              // Depth-of-field blur capped cleanly for silky 60fps GPUI rendering
              const blurValue = () => {
                if (!isSynced()) return "none";
                const d = dist();
                if (d === 0) return "none";
                if (d === 1) return "blur(2px)";
                if (d === 2) return "blur(4.2px)";
                return "blur(6px)";
              };
              const lineOpacity = () => {
                if (!isSynced()) return 0.88;
                if (active()) return backing() ? 0.84 : 0.96;
                if (past()) return dist() === 1 ? 0.42 : 0.22;
                const d = dist();
                if (d === 1) return backing() ? 0.46 : 0.62;
                if (d === 2) return 0.38;
                return 0.22;
              };
              const mainFontSize = () => {
                const fs = baseFs();
                if (backing()) return Math.round(fs * 0.66);
                if (active()) return fs;
                return Math.round(fs * 0.94);
              };
              const mainLineHeight = () => Math.round(mainFontSize() * 1.16);
              const hasWords = () => Boolean(line().words && line().words!.length > 0);
              const gapDots = () => interludeBefore(idx());
              const wordGap = () => Math.round(mainFontSize() * 0.22);

              return (
                <View
                  onLayout={(e) => {
                    lineYs.set(idx(), e.bounds.origin.y);
                  }}
                  style={{ gap: 12, marginTop: backing() ? -Math.round(lineGap() * 0.45) : 0 }}
                >
                  <If when={Boolean(gapDots())}>
                    <InterludeDots progress={gapDots()?.progress ?? 0} stacked={props.stacked} />
                  </If>
                  <View
                    role="button"
                    onPress={() => {
                      if (line().time >= 0) {
                        manualScrollUntil = 0;
                        lastAutoIdx = -1;
                        seekTo(line().time);
                      }
                    }}
                    style={{
                      flexDirection: "row",
                      alignItems: "baseline",
                      gap: 14,
                      cursor: line().time >= 0 ? "pointer" : "default",
                      opacity: lineOpacity(),
                      filter: blurValue(),
                      transform: [{ translateX: active() ? 2 : 0 }],
                      transitionProperty: "opacity, transform",
                      transitionDuration: "180ms",
                    }}
                  >
                    <If when={settings().showTimestamps && line().time >= 0}>
                      <Text
                        style={{
                          color: active() ? "rgba(255,255,255,0.68)" : "rgba(255,255,255,0.34)",
                          fontSize: 10.5,
                          width: 32,
                          fontVariant: ["tabular-nums"],
                        }}
                      >
                        {formatTime(line().time)}
                      </Text>
                    </If>
                    <If
                      when={active() && hasWords()}
                      else={
                        <Text
                          style={{
                            flex: 1,
                            color: active() ? "#f4f2f7" : "rgba(244,242,247,0.92)",
                            fontSize: mainFontSize(),
                            fontWeight: backing() ? "600" : isSynced() ? "700" : "500",
                            lineHeight: mainLineHeight(),
                            letterSpacing: backing() ? -0.4 : active() ? -1.1 : -0.95,
                            textShadow: "none",
                          }}
                        >
                          {line().text}
                        </Text>
                      }
                    >
                      <View
                        style={{
                          flex: 1,
                          flexDirection: "row",
                          flexWrap: "wrap",
                          alignItems: "baseline",
                        }}
                      >
                        <Each of={line().words ?? []} key={(w, wi) => `${wi}-${w.start}-${w.text}`}>
                          {(word) => {
                            const progress = () => {
                              const w = word();
                              const t = lyricTime();
                              if (t <= w.start) return 0;
                              if (t >= w.end) return 1;
                              return (t - w.start) / Math.max(0.05, w.end - w.start);
                            };
                            const singing = () => {
                              const p = progress();
                              return p > 0 && p < 1;
                            };
                            return (
                              <Text
                                style={{
                                  color: "#f8f6fb",
                                  opacity: 0.4 + progress() * 0.6,
                                  fontSize: mainFontSize(),
                                  fontWeight: backing() ? "600" : "700",
                                  lineHeight: mainLineHeight(),
                                  letterSpacing: backing() ? -0.4 : -1.1,
                                  marginRight: word().spaceAfter ? wordGap() : 0,
                                  textShadow:
                                    settings().lyricsBloom && singing()
                                      ? `0 0 18px ${activeMatugen().lyricGlow}`
                                      : "none",
                                }}
                              >
                                {word().text}
                              </Text>
                            );
                          }}
                        </Each>
                      </View>
                    </If>
                  </View>
                </View>
              );
            }}
          </Each>
        </Scroll>
      </View>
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
      <View style={{ gap: 8 }}>
        <Text style={{ color: "#ffffff", fontSize: 14.5, fontWeight: "700" }}>Now playing</Text>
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
        <Text style={{ color: "#ffffff", fontSize: 14.5, fontWeight: "700" }}>Playing next</Text>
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
                <Text
                  style={{ color: "#f4f4f5", fontSize: 12.5, fontWeight: "600", numberOfLines: 1 }}
                >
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

  // Unified Matugen choreography:
  // 1) FloatingPlayerPill squeezes into the Matugen teardrop & glides to center (0 -> 455ms).
  // 2) At center it immediately becomes the Material flower, rotating a full turn while
  //    expanding smoothly past every corner with a soft ease-out landing (435 -> 975ms).
  // 3) As soon as the flower hits full corner coverage (~810ms), Now Playing crossfades straight
  //    in at scale 1 so both finish together with zero slam and zero pause (810 -> 975ms).
  const mounted = signal(false);
  const viewOpacity = createAnimatedValue(0);
  const scrimOpacity = createAnimatedValue(0);
  const flowerScale = createAnimatedValue(FLOWER_START_SCALE);
  const flowerRotate = createAnimatedValue(0);
  const flowerOpacity = createAnimatedValue(0);
  const sheetOpacity = createAnimatedValue(0);
  const sheetScale = createAnimatedValue(0.95);

  let runId = 0;
  let activeAnim: { stop(): void } | null = null;
  let lastOpen = nowPlayingOpen();

  const stopAll = () => {
    if (activeAnim) {
      activeAnim.stop();
      activeAnim = null;
    }
  };

  effect(() => {
    const open = nowPlayingOpen();
    if (open === lastOpen) return;
    lastOpen = open;
    const myRun = ++runId;
    stopAll();

    if (open) {
      mounted.set(true);
      if (reduceMotion()) {
        viewOpacity.set(1);
        scrimOpacity.set(0);
        flowerOpacity.set(0);
        sheetOpacity.set(1);
        sheetScale.set(1);
        return;
      }

      viewOpacity.set(1);
      scrimOpacity.set(0);
      flowerScale.set(FLOWER_START_SCALE);
      flowerRotate.set(0);
      flowerOpacity.set(0);
      sheetOpacity.set(0);
      sheetScale.set(1);

      // Cover all four corners solidly at the petal dimples on any aspect ratio
      const halfDiag = Math.hypot(winW(), winH()) / 2;
      const bloomScale = Math.ceil((halfDiag / FLOWER_INNER_RADIUS) * 1.06 * 10) / 10;

      const anim = Animated.parallel([
        // Solid OLED scrim behind the transforming pill-teardrop and flower
        Animated.timing(scrimOpacity, { toValue: 0.98, duration: 280, easing: EASE_OUT_EXPO }),

        // Phase 2 (435 -> 975ms): Material flower replaces the teardrop at matched size,
        // rotating and growing smoothly past every corner with a soft ease-out finish.
        Animated.sequence([
          Animated.delay(FLOWER_START_MS),
          Animated.timing(flowerOpacity, { toValue: 1, duration: 35, easing: EASE_OUT_EXPO }),
        ]),
        Animated.sequence([
          Animated.delay(FLOWER_START_MS),
          Animated.timing(flowerScale, {
            toValue: bloomScale,
            duration: FLOWER_DURATION_MS,
            easing: BLOOM_EXPAND_EASE,
          }),
        ]),
        Animated.sequence([
          Animated.delay(FLOWER_START_MS),
          Animated.timing(flowerRotate, {
            toValue: 1,
            duration: FLOWER_DURATION_MS,
            easing: SPIN_EASE,
          }),
        ]),

        // Phase 3 (810 -> 955ms): Reveal Now Playing at scale 1 the instant the flower
        // reaches 100% corner coverage (no post-bloom wait and no scale re-rasterization).
        Animated.sequence([
          Animated.delay(SHEET_REVEAL_MS),
          Animated.timing(sheetOpacity, { toValue: 1, duration: 145, easing: EASE_OUT_EXPO }),
        ]),
      ]);
      activeAnim = anim;
      anim.start(({ finished }) => {
        if (finished && myRun === runId && nowPlayingOpen()) {
          activeAnim = null;
          scrimOpacity.set(0);
          flowerOpacity.set(0);
        }
      });
      return;
    }

    if (!mounted()) return;
    if (reduceMotion()) {
      viewOpacity.set(0);
      sheetOpacity.set(0);
      mounted.set(false);
      return;
    }

    // Clean close: gentle fade/settle straight back to the app (no flower or teardrop replay)
    scrimOpacity.set(0);
    flowerOpacity.set(0);

    const closeAnim = Animated.parallel([
      Animated.timing(sheetOpacity, { toValue: 0, duration: 180, easing: EASE_IN_EXIT }),
      Animated.timing(sheetScale, { toValue: 0.97, duration: 190, easing: EASE_IN_EXIT }),
      Animated.timing(viewOpacity, { toValue: 0, duration: 200, easing: EASE_IN_EXIT }),
    ]);
    activeAnim = closeAnim;
    closeAnim.start(({ finished }) => {
      if (finished && myRun === runId && !nowPlayingOpen()) {
        activeAnim = null;
        mounted.set(false);
      }
    });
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
    return `radial-gradient(ellipse at 28% 12%, ${c1}99 0%, ${c3}cc 38%, ${c2} 76%, ${activeMatugen().surfaceTint} 100%)`;
  };

  const shellTint = () => {
    if (!settings().ambientBackdrop) return "#14151a";
    return activeMatugen().surfaceTint;
  };

  const flowerFrame = () => ({
    left: Math.round((winW() - FLOWER_SIZE) / 2),
    top: Math.round((winH() - FLOWER_SIZE) / 2),
  });

  // Downscale the heavily blurred backdrop before blurring so the reveal never stalls a frame
  const ambientBackdropFrame = computed(() => {
    const w = winW();
    const h = winH();
    const aw = Math.min(300, Math.max(120, Math.ceil(w / 4.6)));
    const ah = Math.max(80, Math.ceil((aw * h) / Math.max(1, w)));
    const scale = Math.max(w / aw, h / ah) * 1.24;
    const blur = Math.max(6, Math.round(68 / scale));
    return {
      left: Math.round((w - aw) / 2),
      top: Math.round((h - ah) / 2),
      width: aw,
      height: ah,
      scale,
      blur,
    };
  });

  const statusBadge = () => {
    const s = audioStatus();
    if (s === "resolving") return "CONNECTING…";
    if (s === "buffering") return "BUFFERING…";
    if (s === "preview-clock") return "PREVIEW";
    const t = track();
    if (t.isLocal) return "LOCAL";
    if (t.isPreview) return "30S PREVIEW";
    return null;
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
          pointerEvents: nowPlayingOpen() ? "auto" : "none",
          opacity: viewOpacity,
        }}
      >
        {/* Soft OLED dark scrim behind the falling teardrop and rotating flower */}
        <View
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            backgroundColor: "#08080b",
            opacity: scrimOpacity,
            pointerEvents: "none",
          }}
        />

        {/* Actual Now Playing stage blooms directly over the full-screen flower (zIndex 72 > flower 71) */}
        <View
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            zIndex: 72,
            backgroundColor: shellTint(),
            overflow: "hidden",
            opacity: sheetOpacity,
            transform: [{ scale: sheetScale }],
          }}
        >
          {/* Seamless full-bleed blurred artwork atmosphere (downscaled for jank-free GPU blur) */}
          <If when={settings().ambientBackdrop}>
            <View
              style={{
                position: "absolute",
                left: ambientBackdropFrame().left,
                top: ambientBackdropFrame().top,
                width: ambientBackdropFrame().width,
                height: ambientBackdropFrame().height,
                filter: `blur(${ambientBackdropFrame().blur}px) saturate(1.22) brightness(0.72)`,
                transformOrigin: "center center",
                transform: [{ scale: ambientBackdropFrame().scale }],
                pointerEvents: "none",
              }}
            >
              <AlbumArt
                track={track()}
                width={ambientBackdropFrame().width}
                height={ambientBackdropFrame().height}
                borderRadius={0}
                showWordmark={false}
              />
            </View>
          </If>
          <View
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
              backgroundImage: ambientBg(),
              opacity: settings().ambientBackdrop ? 0.34 : 1,
              pointerEvents: "none",
            }}
          />

          {/* Soft-feathered crisp left artwork + matched bridge gradient into blurred right side */}
          <If when={!isStacked()}>
            <View
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                bottom: 0,
                width: "50%",
                overflow: "hidden",
                pointerEvents: "none",
              }}
            >
              <AlbumArt track={track()} flexFill borderRadius={0} showWordmark={true} />
              <View
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  backgroundImage: `linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,0) 32%, ${shellTint()}c2 68%, ${shellTint()}ff 100%)`,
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
                    "linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(8,8,14,0.52) 56%, rgba(6,6,12,0.82) 100%)",
                }}
              />
              <View
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  height: "16%",
                  backgroundImage:
                    "linear-gradient(to bottom, rgba(0,0,0,0.34) 0%, rgba(0,0,0,0) 100%)",
                }}
              />
            </View>
            <View
              style={{
                position: "absolute",
                top: 0,
                left: "49.9%",
                right: 0,
                bottom: 0,
                backgroundImage: `linear-gradient(to right, ${shellTint()}ff 0%, ${shellTint()}c2 22%, ${shellTint()}62 60%, ${shellTint()}4a 100%)`,
                pointerEvents: "none",
              }}
            />
            <View
              style={{
                position: "absolute",
                left: "49.9%",
                right: 0,
                bottom: 0,
                height: "28%",
                backgroundImage:
                  "linear-gradient(to top, rgba(6,6,12,0.44) 0%, rgba(6,6,12,0) 100%)",
                pointerEvents: "none",
              }}
            />
          </If>

          {/* Inner controls, metadata & lyrics/queue */}
          <View
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
            }}
          >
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
                <Icon name={isFullscreen() ? "shrink" : "expand"} size={13} color="#111113" />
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
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "baseline",
                        gap: 8,
                        flexWrap: "wrap",
                      }}
                    >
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
                    <If when={Boolean(statusBadge())}>
                      <View
                        style={{
                          alignSelf: "flex-start",
                          paddingHorizontal: 8,
                          paddingVertical: 2,
                          borderRadius: 999,
                          backgroundColor: "rgba(255,255,255,0.12)",
                        }}
                      >
                        <Text
                          style={{
                            color: activeMatugen().primary,
                            fontSize: 9.5,
                            fontWeight: "700",
                            letterSpacing: 0.6,
                          }}
                        >
                          {statusBadge()}
                        </Text>
                      </View>
                    </If>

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
                        <Text
                          style={{
                            color: "rgba(255,255,255,0.72)",
                            fontSize: 10.5,
                            fontVariant: ["tabular-nums"],
                          }}
                        >
                          {formatTime(currentTime())}
                        </Text>
                        <Text
                          style={{
                            color: "rgba(255,255,255,0.72)",
                            fontSize: 10.5,
                            fontVariant: ["tabular-nums"],
                          }}
                        >
                          {formatTime(duration())}
                        </Text>
                      </View>
                    </View>

                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 18,
                      }}
                    >
                      <View
                        role="button"
                        onPress={() => toggleShuffle()}
                        style={{ cursor: "pointer" }}
                      >
                        <Icon
                          name="shuffle"
                          size={16}
                          color={shuffle() ? "#ffffff" : "rgba(255,255,255,0.55)"}
                        />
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
                      <View
                        role="button"
                        onPress={() => cycleRepeatMode()}
                        style={{ cursor: "pointer" }}
                      >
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
                      <LyricsPane stacked={true} winW={winW()} winH={winH()} />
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
              <View style={{ flex: 1, flexDirection: "row" }}>
                {/* Left half: bottom metadata, scrubbable Slider, centered 5-button transport */}
                <View
                  style={{
                    width: "50%",
                    justifyContent: "flex-end",
                    paddingLeft: 64,
                    paddingRight: 36,
                    paddingBottom: 44,
                    gap: 12,
                  }}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "baseline",
                      gap: 10,
                      flexWrap: "wrap",
                    }}
                  >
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
                    <Text style={{ color: "rgba(255,255,255,0.72)", fontSize: 12.5 }}>
                      {track().album} - {track().artist}
                    </Text>
                    <If when={Boolean(statusBadge())}>
                      <Text
                        style={{
                          color: "rgba(255,255,255,0.42)",
                          fontSize: 9.5,
                          fontWeight: "600",
                          letterSpacing: 0.6,
                        }}
                      >
                        {statusBadge()}
                      </Text>
                    </If>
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
                    paddingLeft: Math.round(Math.max(28, winW() * 0.032)),
                    paddingRight: Math.round(Math.max(68, winW() * 0.055)),
                  }}
                >
                  <View style={{ flex: 1, opacity: panelAnim }}>
                    <If when={nowPlayingPanel() === "lyrics"} else={<QueuePane stacked={false} />}>
                      <LyricsPane stacked={false} winW={winW()} winH={winH()} />
                    </If>
                  </View>
                </View>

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
                    <Text
                      style={{ color: "rgba(255,255,255,0.78)", fontSize: 11.5, fontWeight: "600" }}
                    >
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

            <If when={morePresence.mounted()}>
              <MoreActionsMenu
                stacked={isStacked()}
                progress={morePresence.progress}
                interactive={morePresence.interactive()}
              />
            </If>
          </View>
        </View>

        {/* Rotating 6-petal Matugen flower blooming dead center, then expanding big */}
        <View
          testID="np-flower"
          style={{
            position: "absolute",
            left: flowerFrame().left,
            top: flowerFrame().top,
            width: FLOWER_SIZE,
            height: FLOWER_SIZE,
            zIndex: 71,
            pointerEvents: "none",
            opacity: flowerOpacity,
            transform: [
              { scale: flowerScale },
              {
                rotate: flowerRotate.interpolate({
                  inputRange: [0, 1],
                  outputRange: ["0deg", "360deg"],
                  extrapolate: "extend",
                }),
              },
            ],
          }}
        >
          <FlowerGraphic size={FLOWER_SIZE} palette={activeMatugen} />
        </View>
      </View>
    </If>
  );
}
