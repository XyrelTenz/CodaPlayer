import { Animated, View, computed, createAnimatedValue, effect, signal, windowSize } from "nsh";
import { Slider } from "nsh/base";
import { currentWindow } from "nsh/desktop";
import { SPRING_SNAPPY, createKeyedEntrance, createPresence } from "../../core/motion";
import {
  activeMatugen,
  currentTrack,
  duration,
  moreMenuOpen,
  muted,
  nowPlayingOpen,
  nowPlayingPanel,
  setVolume,
  settings,
  toggleMute,
  volume,
  volumePopoverOpen,
} from "../../core/state";
import { AlbumArt } from "../../shared/components/AlbumArt";
import { IconButton } from "../../shared/components/IconButton";
import { LyricsPane } from "./LyricsPane";
import { MoreActionsMenu } from "./MoreActionsMenu";
import { PlayerControls, PlayerToolbar } from "./PlayerControls";
import { QueuePane } from "./QueuePane";
import { FlowerGraphic } from "./FlowerGraphic";
import {
  FLOWER_SIZE,
  contentY,
  flowerDepth,
  flowerOpacity,
  flowerPetals,
  flowerScale,
  flowerTurn,
  flowerY,
  playerMounted,
  scrimOpacity,
  sheetOpacity,
  usePlayerMorph,
} from "./playerMorph";

export function NowPlayingSheet() {
  const win = currentWindow();
  const isFullscreen = signal(false);
  const track = () => currentTrack();

  const winW = () => windowSize().width || 1280;
  const winH = () => windowSize().height || 760;
  const isStacked = () => winW() < 820;
  const stackedArtHeight = () => Math.round(Math.min(220, winH() * 0.24));

  usePlayerMorph();

  // Shows the backdrop imperceptibly for a moment after it changes, to draw it while idle
  const backdropWarmth = createAnimatedValue(0);
  effect(() => {
    track().id;
    track().artworkUrl;
    winW();
    winH();
    const timer = setTimeout(() => {
      backdropWarmth.keyframes([0.004, 0.004, 0], { duration: 200 });
    }, 350);
    return () => clearTimeout(timer);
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

  return (
    <>
      {/* Always mounted, so artwork and flower are drawn before the morph needs them */}
      <View
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          zIndex: 55,
          overflow: "hidden",
          pointerEvents: "none",
        }}
      >
        <View
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            backgroundColor: "#08080b",
            opacity: scrimOpacity,
          }}
        />
        <View
          testID="np-flower"
          style={{
            position: "absolute",
            left: Math.round((winW() - FLOWER_SIZE) / 2),
            top: Math.round((winH() - FLOWER_SIZE) / 2),
            width: FLOWER_SIZE,
            height: FLOWER_SIZE,
            opacity: flowerOpacity,
            transform: [
              { translateY: flowerY },
              { scale: flowerScale },
              {
                rotate: flowerTurn.interpolate({
                  inputRange: [0, 360],
                  outputRange: ["0deg", "360deg"],
                }),
              },
            ],
          }}
        >
          <FlowerGraphic petals={flowerPetals} depth={flowerDepth} palette={activeMatugen} />
        </View>
        <View
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            backgroundColor: shellTint(),
            overflow: "hidden",
            opacity: Animated.add(sheetOpacity, backdropWarmth),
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

          {/* Crisp artwork on the left, melting into the blurred right side */}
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
                  backgroundImage: `linear-gradient(to right, ${shellTint()}00 0%, ${shellTint()}00 32%, ${shellTint()}c2 68%, ${shellTint()}ff 100%)`,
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
            {/* Across both halves, or the middle shows a seam; eased, or they show an edge */}
            <View
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                bottom: 0,
                height: Math.max(340, Math.round(winH() * 0.46)),
                backgroundImage: `linear-gradient(to top, ${shellTint()}f5 0%, ${shellTint()}eb 34%, ${shellTint()}c2 56%, ${shellTint()}66 78%, ${shellTint()}1f 92%, ${shellTint()}00 100%)`,
                pointerEvents: "none",
              }}
            />
            <View
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                height: "14%",
                backgroundImage:
                  "linear-gradient(to bottom, rgba(0,0,0,0.32) 0%, rgba(0,0,0,0.12) 55%, rgba(0,0,0,0) 100%)",
                pointerEvents: "none",
              }}
            />
          </If>
        </View>
      </View>

      <If when={playerMounted()}>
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
            zIndex: 56,
            overflow: "hidden",
            pointerEvents: nowPlayingOpen() ? "auto" : "none",
            // Ahead of its backdrop, so its text never ghosts over the screen behind
            opacity: sheetOpacity.interpolate({
              inputRange: [0.4, 1],
              outputRange: [0, 1],
              extrapolate: "clamp",
            }),
            transform: [{ translateY: contentY }],
          }}
        >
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
              <IconButton
                testID="np-close"
                icon="close"
                label="Close Now Playing"
                tone="tonal"
                height={40}
                iconSize={16}
                onPress={() => {
                  moreMenuOpen.set(false);
                  volumePopoverOpen.set(false);
                  nowPlayingOpen.set(false);
                }}
              />
              <IconButton
                testID="np-fullscreen"
                icon={isFullscreen() ? "shrink" : "expand"}
                label="Toggle fullscreen"
                tone="tonal"
                selected={isFullscreen()}
                height={40}
                iconSize={16}
                onPress={() => {
                  const next = !isFullscreen();
                  isFullscreen.set(next);
                  try {
                    win.setMode(next ? "fullScreen" : "normal");
                  } catch {
                    // ignore off-desktop
                  }
                }}
              />
            </View>

            {/* Side by side from 820 wide, stacked below */}
            <If
              when={!isStacked()}
              else={
                <View style={{ flex: 1, paddingBottom: 78 }}>
                  {/* Carries the color the artwork fades to on into the backdrop */}
                  <View
                    style={{
                      position: "absolute",
                      top: stackedArtHeight(),
                      left: 0,
                      right: 0,
                      height: 260,
                      backgroundImage: `linear-gradient(to bottom, ${shellTint()}ff 0%, ${shellTint()}d9 40%, ${shellTint()}00 100%)`,
                      pointerEvents: "none",
                    }}
                  />
                  <View
                    style={{
                      position: "relative",
                      height: stackedArtHeight(),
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
                        height: "60%",
                        backgroundImage: `linear-gradient(to bottom, ${shellTint()}00 0%, ${shellTint()}d9 68%, ${shellTint()} 100%)`,
                      }}
                    />
                  </View>
                  <View style={{ paddingHorizontal: 20 }}>
                    <PlayerControls stacked={true} />
                  </View>
                  <View
                    style={{ flex: 1, paddingHorizontal: 20, marginTop: 10, opacity: panelAnim }}
                  >
                    <If when={nowPlayingPanel() === "lyrics"} else={<QueuePane stacked={true} />}>
                      <LyricsPane stacked={true} winW={winW()} winH={winH()} />
                    </If>
                  </View>
                  <View
                    style={{
                      position: "absolute",
                      left: 0,
                      right: 0,
                      bottom: 12,
                      alignItems: "center",
                      pointerEvents: "box-none",
                    }}
                  >
                    <PlayerToolbar vertical={false} />
                  </View>
                </View>
              }
            >
              <View style={{ flex: 1, flexDirection: "row" }}>
                <View
                  style={{
                    width: "50%",
                    justifyContent: "flex-end",
                    paddingLeft: winW() < 1100 ? 40 : 64,
                    paddingRight: winW() < 1100 ? 28 : 48,
                    paddingBottom: 40,
                  }}
                >
                  <View style={{ width: "100%", maxWidth: 620 }}>
                    <PlayerControls stacked={false} />
                  </View>
                </View>

                {/* Lyrics or queue, clear of the toolbar on the right */}
                <View
                  style={{
                    flex: 1,
                    paddingLeft: Math.round(Math.max(28, winW() * 0.032)),
                    paddingRight: Math.round(Math.max(84, winW() * 0.06)),
                    opacity: panelAnim,
                  }}
                >
                  <If when={nowPlayingPanel() === "lyrics"} else={<QueuePane stacked={false} />}>
                    <LyricsPane stacked={false} winW={winW()} winH={winH()} />
                  </If>
                </View>

                <View style={{ position: "absolute", right: 16, bottom: 20, zIndex: 65 }}>
                  <PlayerToolbar vertical={true} />
                </View>
              </View>
            </If>

            {/* Volume popover */}
            <If when={volumePresence.mounted()}>
              <View
                onPress={() => {}}
                style={{
                  position: "absolute",
                  right: isStacked() ? 16 : 84,
                  bottom: isStacked() ? 80 : 168,
                  width: 232,
                  borderRadius: 28,
                  backgroundColor: activeMatugen().surfaceContainerHigh,
                  boxShadow: "0 12px 32px rgba(0, 0, 0, 0.5)",
                  paddingLeft: 6,
                  paddingRight: 20,
                  paddingVertical: 6,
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
                <IconButton
                  icon={muted() || volume() === 0 ? "volume-muted" : "volume"}
                  label={muted() ? "Unmute" : "Mute"}
                  onPress={() => toggleMute()}
                />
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
                    trackClass="h-10 justify-center cursor-pointer"
                    indicatorClass="h-3 rounded-full"
                    indicatorStyle={{ backgroundColor: activeMatugen().secondaryContainer }}
                    rangeClass="rounded-full"
                    rangeStyle={{ backgroundColor: activeMatugen().primary }}
                    thumbClass="w-1 h-7 rounded-full"
                    thumbStyle={{ backgroundColor: activeMatugen().primary }}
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
      </If>
    </>
  );
}
