import {
  Animated,
  View,
  computed,
  createAnimatedValue,
  effect,
  signal,
  windowSize,
  type ViewStyle,
} from "nsh";
import { Slider } from "nsh/base";
import { currentWindow } from "nsh/desktop";
import { createKeyedEntrance, createPresence } from "../../core/motion";
import {
  activeMatugen,
  closePlayerMenus,
  currentTrack,
  duration,
  isMobile,
  moreMenuOpen,
  muted,
  nowPlayingOpen,
  nowPlayingPanel,
  nowPlayingPanelOpen,
  playerBarOpen,
  setVolume,
  safeBottom,
  safeTop,
  settings,
  toggleMute,
  volume,
  volumePopoverOpen,
} from "../../core/state";
import { AlbumArt } from "../../shared/components/AlbumArt";
import { IconButton } from "../../shared/components/IconButton";
import { MORPH_CLOSE_MS, Morph } from "../../shared/components/Morph";
import { LyricsPane } from "./LyricsPane";
import { MoreActionsMenu } from "./MoreActionsMenu";
import {
  BAR_GAP,
  BAR_PADDING,
  BAR_WIDTH,
  PlayerChoices,
  PlayerControls,
  PlayerToolbar,
} from "./PlayerControls";
import { QueuePane } from "./QueuePane";
import { FlowerGraphic } from "./FlowerGraphic";
import { BarButton } from "./BarButton";
import { GrabLine, PullArea } from "./GrabLine";
import {
  FLOWER_SIZE,
  contentY,
  DOCKED_COVER,
  PILL_PADDING,
  coverTravels,
  dragY,
  flowerDepth,
  flowerOpacity,
  flowerPetals,
  flowerScale,
  flowerTurn,
  flowerY,
  edgesAt,
  isHeld,
  isPulled,
  openness,
  playerMounted,
  scrimOpacity,
  sheetOpacity,
  pillCoat,
  pillGrows,
  pillMetrics,
  revealed,
  settleCurve,
  usePlayerMorph,
} from "./playerMorph";

/** What everything in a narrow window lines up with, the buttons in the corner included. */
const STACKED_EDGE = 16;
/** Down to below the button in the corner, or the grab line alone. */
const BELOW_BUTTON = STACKED_EDGE + 40 + 8;
const BELOW_LINE = 44;
/** The corners of the player while it is off the window's top. */
const PULLED_RADIUS = 28;
/** Beside the toolbar, for what opens from it. */
const BESIDE_TOOLBAR = 84;
const ABOVE_CONTROLS = 12;
/** From the toolbar's foot to its volume button. */
const VOLUME_RISE = 148;
/** What the button that closes the bar takes up at its foot. */
const CLOSE_ROOM = BAR_WIDTH - BAR_PADDING + BAR_GAP * 2;
const VOLUME_WIDTH = 232;

/** Down only: there is nothing under the window's foot to show. */
const pulledDown = dragY.interpolate({
  inputRange: [0, 1],
  outputRange: [0, 1],
  extrapolateLeft: "clamp",
  extrapolateRight: "extend",
});

export function NowPlayingSheet() {
  const win = currentWindow();
  const isFullscreen = signal(false);
  const track = () => currentTrack();

  const winW = () => windowSize().width || 1280;
  const winH = () => windowSize().height || 760;
  const isStacked = () => winW() < 820;
  const controlsHeight = signal(236);
  // Fades out behind the title; in a slim window sooner, to show more than a strip of the cover
  const stackedArtHeight = () =>
    Math.round(Math.min(winH() - controlsHeight() + 56, winW() * 1.3));

  // In a narrow window it comes out of a button beside the title
  const toolbarBottom = () => (isStacked() ? controlsHeight() - BAR_WIDTH : 20);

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
  // In a narrow window they take turns
  const coverPresence = createPresence(() => !nowPlayingPanelOpen(), { exitDuration: 140 });
  const panelPresence = createPresence(nowPlayingPanelOpen, { exitDuration: 140 });
  const barPresence = createPresence(
    () => nowPlayingOpen() && playerBarOpen() && isStacked(),
    { exitDuration: MORPH_CLOSE_MS },
  );
  const morePresence = createPresence(() => nowPlayingOpen() && moreMenuOpen(), {
    exitDuration: MORPH_CLOSE_MS,
  });
  const volumePresence = createPresence(() => nowPlayingOpen() && volumePopoverOpen(), {
    exitDuration: MORPH_CLOSE_MS,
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

  // Eased, or it shows an edge
  const coverFade = () =>
    `linear-gradient(to bottom, ${shellTint()}00 0%, ${shellTint()}1b 20%, ${shellTint()}5a 40%, ${shellTint()}a5 60%, ${shellTint()}e5 80%, ${shellTint()}ff 100%)`;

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

  const between = (atPill: number, atPlayer: number) => atPill + (atPlayer - atPill) * edgesAt();
  /** The part of the player that shows while it grows out of the pill: at first, the pill. */
  const grownClip = () => {
    if (!pillGrows()) return "none";
    const pill = pillMetrics();
    const side = between((winW() - pill.width) / 2, 0);
    const below = between(winH() - pill.height, 0);
    return `inset(0px ${side}px ${below}px ${side}px round ${between(pill.height / 2, 0)}px)`;
  };
  // In step with `openness`, which is all that can be moved without a transition
  const settles = (): ViewStyle => ({
    transitionProperty: pillGrows() && !isHeld() ? "clip-path" : "none",
    transitionTimingFunction: settleCurve(),
  });
  const alongWithPill = (atPill: number, atPlayer: number) =>
    openness.interpolate({ inputRange: [0, 1], outputRange: [atPill, atPlayer] });

  // Square, for the pill's cover to be this one made small; only cut to the large one's shape
  const coverSize = () => Math.max(winW(), stackedArtHeight());
  const travellingCover = (): ViewStyle => {
    const size = coverSize();
    const cutX = between(0, (size - winW()) / 2);
    const cutY = between(0, (size - stackedArtHeight()) / 2);
    const pill = pillMetrics();
    const x = (winW() - pill.width) / 2 + PILL_PADDING + DOCKED_COVER / 2;
    return {
      transform: [
        { translateX: alongWithPill(x - winW() / 2, 0) },
        { translateY: alongWithPill(pill.height / 2 - stackedArtHeight() / 2, 0) },
        { scale: alongWithPill(DOCKED_COVER / size, 1) },
      ],
      clipPath: `inset(${cutY}px ${cutX}px ${cutY}px ${cutX}px round ${between(size / 2, 0)}px)`,
    };
  };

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
            // Out of the pill's glass, which is see-through as well
            opacity: isMobile()
              ? Animated.multiply(
                  Animated.add(sheetOpacity, backdropWarmth),
                  openness.interpolate({ inputRange: [0, 0.1], outputRange: [0.7, 1], extrapolate: "clamp" }),
                )
              : Animated.add(sheetOpacity, backdropWarmth),
            borderTopLeftRadius: isPulled() ? PULLED_RADIUS : 0,
            borderTopRightRadius: isPulled() ? PULLED_RADIUS : 0,
            transform: [{ translateY: isMobile() ? alongWithPill(pillMetrics().top, 0) : pulledDown }],
            clipPath: grownClip(),
            ...settles(),
          }}
        >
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

          <If when={isMobile()}>
            <View
              style={{
                position: "absolute",
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
                backgroundColor: activeMatugen().surfaceContainerHigh,
                opacity: pillCoat,
                pointerEvents: "none",
              }}
            />
            <View
              testID="np-travelling-cover"
              style={[
                {
                  position: "absolute",
                  left: (winW() - coverSize()) / 2,
                  top: (stackedArtHeight() - coverSize()) / 2,
                  width: coverSize(),
                  height: coverSize(),
                  visibility: coverTravels() ? "visible" : "hidden",
                },
                travellingCover(),
                settles(),
              ]}
            >
              <AlbumArt
                track={track()}
                width={coverSize()}
                height={coverSize()}
                borderRadius={0}
                showWordmark={false}
              />
            </View>
            <View
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: stackedArtHeight() / 2,
                height: stackedArtHeight() / 2,
                backgroundImage: coverFade(),
                opacity: revealed,
                visibility: coverTravels() ? "visible" : "hidden",
              }}
            />
          </If>
        </View>
      </View>

      <If when={playerMounted()}>
        <View
          testID="now-playing-view"
          onPress={() => {
            closePlayerMenus();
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
            opacity: isMobile()
              ? revealed
              : sheetOpacity.interpolate({
                  inputRange: [0.4, 1],
                  outputRange: [0, 1],
                  extrapolate: "clamp",
                }),
            borderTopLeftRadius: isPulled() ? PULLED_RADIUS : 0,
            borderTopRightRadius: isPulled() ? PULLED_RADIUS : 0,
            transform: isMobile()
              ? [{ translateY: alongWithPill(pillMetrics().top, 0) }]
              : [{ translateY: contentY }, { translateY: pulledDown }],
            clipPath: grownClip(),
            ...settles(),
          }}
        >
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
                top: 0,
                left: 0,
                right: 0,
                height: safeTop() + BELOW_LINE,
                zIndex: 63,
              }}
            >
              <PullArea testID="np-pull-top" active>
                <View style={{ alignItems: "center", paddingTop: safeTop() }}>
                  <GrabLine />
                </View>
              </PullArea>
            </View>

            <View
              style={{
                position: "absolute",
                top: STACKED_EDGE,
                left: STACKED_EDGE,
                zIndex: 64,
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
              }}
            >
              <If when={!isMobile()}>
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
                    } catch {}
                  }}
                />
              </If>
            </View>

            {/* Side by side from 820 wide; below, one at a time over the controls */}
            <If
              when={!isStacked()}
              else={
                <View style={{ flex: 1 }}>
                  <View
                    accessibilityElementsHidden={nowPlayingPanelOpen()}
                    style={{
                      position: "absolute",
                      top: 0,
                      left: 0,
                      right: 0,
                      bottom: 0,
                      opacity: coverPresence.progress,
                      // Kept: drawing the cover again on the way back drops frames
                      visibility: coverPresence.mounted() ? "visible" : "hidden",
                      pointerEvents: "none",
                    }}
                  >
                    {/* Carries the color the artwork fades to on into the backdrop */}
                    <View
                      style={{
                        position: "absolute",
                        top: stackedArtHeight(),
                        left: 0,
                        right: 0,
                        height: 260,
                        backgroundImage: `linear-gradient(to bottom, ${shellTint()}ff 0%, ${shellTint()}e5 20%, ${shellTint()}a5 40%, ${shellTint()}5a 60%, ${shellTint()}1b 80%, ${shellTint()}00 100%)`,
                      }}
                    />
                    <View
                      testID="np-cover"
                      style={{
                        height: stackedArtHeight(),
                        width: "100%",
                        overflow: "hidden",
                        // The one that travels is drawn in its place
                        opacity: coverTravels() ? 0 : 1,
                        transformOrigin: "center top",
                        transform: [
                          {
                            scale: coverPresence.progress.interpolate({
                              inputRange: [0, 1],
                              outputRange: [1.05, 1],
                            }),
                          },
                        ],
                      }}
                    >
                      <AlbumArt track={track()} flexFill borderRadius={0} showWordmark={false} />
                      <View
                        style={{
                          position: "absolute",
                          left: 0,
                          right: 0,
                          bottom: 0,
                          height: "50%",
                          backgroundImage: coverFade(),
                        }}
                      />
                    </View>
                  </View>

                  {/* The cover can be pulled down too, not only the line */}
                  <PullArea testID="np-pull-cover" active={!nowPlayingPanelOpen()}>
                    <If when={panelPresence.mounted()}>
                      <View
                        testID="np-panel"
                        style={{
                          flex: 1,
                          paddingTop: isMobile() ? safeTop() + BELOW_LINE : BELOW_BUTTON,
                          paddingLeft: STACKED_EDGE,
                          paddingRight: STACKED_EDGE,
                          paddingBottom: ABOVE_CONTROLS,
                          opacity: Animated.multiply(panelPresence.progress, panelAnim),
                          transform: [
                            {
                              translateY: panelPresence.progress.interpolate({
                                inputRange: [0, 1],
                                outputRange: [24, 0],
                              }),
                            },
                          ],
                          pointerEvents: panelPresence.interactive() ? "auto" : "none",
                        }}
                      >
                        <If
                          when={nowPlayingPanel() === "lyrics"}
                          else={<QueuePane stacked={true} />}
                        >
                          <LyricsPane stacked={true} winW={winW()} winH={winH()} />
                        </If>
                      </View>
                    </If>
                  </PullArea>
                  <View
                    onLayout={(e) => {
                      controlsHeight.set(Math.round(e.bounds.size.height));
                    }}
                    style={{ paddingHorizontal: STACKED_EDGE, paddingBottom: 24 + safeBottom() }}
                  >
                    <PlayerControls stacked={true} />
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

              </View>
            </If>

            <View
              style={{
                position: "absolute",
                right: STACKED_EDGE,
                bottom: toolbarBottom(),
                // Over the bar it closes
                zIndex: isStacked() ? 66 : 63,
              }}
            >
              <If when={isStacked()} else={<PlayerToolbar />}>
                <BarButton />
              </If>
            </View>

            <If when={barPresence.interactive()}>
              <View
                testID="np-bar-scrim"
                accessibilityElementsHidden
                onPress={() => closePlayerMenus()}
                style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, zIndex: 64 }}
              />
            </If>
            <If when={barPresence.mounted()}>
              <Morph
                presence={barPresence}
                testID="np-toolbar"
                radius={BAR_WIDTH / 2}
                scale={0.9}
                melts
                shadow="0 6px 20px rgba(0, 0, 0, 0.36)"
                style={{
                  position: "absolute",
                  right: STACKED_EDGE,
                  bottom: toolbarBottom(),
                  width: BAR_WIDTH,
                  zIndex: 65,
                }}
                surface={{
                  backgroundColor: activeMatugen().surfaceContainerHigh,
                  padding: BAR_PADDING,
                  gap: BAR_GAP,
                }}
              >
                <PlayerChoices onePane />
                {/* Under the button, which stays where it is */}
                <View style={{ height: CLOSE_ROOM - BAR_GAP }} />
              </Morph>
            </If>

            <If when={volumePresence.mounted()}>
              <Morph
                presence={volumePresence}
                radius={28}
                scale={0.7}
                melts
                shadow="0 12px 32px rgba(0, 0, 0, 0.5)"
                style={{
                  position: "absolute",
                  right: BESIDE_TOOLBAR,
                  bottom: toolbarBottom() + VOLUME_RISE + (isStacked() ? CLOSE_ROOM : 0),
                  width: VOLUME_WIDTH,
                  zIndex: 76,
                }}
                surface={{
                  backgroundColor: activeMatugen().surfaceContainerHigh,
                  paddingLeft: 6,
                  paddingRight: 20,
                  paddingVertical: 6,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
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
              </Morph>
            </If>

            <If when={morePresence.mounted()}>
              <MoreActionsMenu toolbarBottom={toolbarBottom()} presence={morePresence} />
            </If>
          </View>
        </View>
      </If>
    </>
  );
}
