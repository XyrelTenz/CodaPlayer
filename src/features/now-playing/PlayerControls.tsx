import { Text, View } from "nsh";
import {
  activeMatugen,
  audioStatus,
  closePlayerMenus,
  currentTrack,
  cycleRepeatMode,
  isLiked,
  isPlaying,
  moreMenuOpen,
  muted,
  nowPlayingPanel,
  nowPlayingPanelOpen,
  repeatMode,
  showPanel,
  shuffle,
  skipNext,
  skipPrev,
  toggleLike,
  togglePlayPause,
  toggleShuffle,
  volume,
  volumePopoverOpen,
} from "../../core/state";
import type { NowPlayingPanel } from "../../core/types/music";
import { Icon } from "../../shared/components/Icons";
import { IconButton } from "../../shared/components/IconButton";
import { WavyProgress } from "./WavyProgress";

function statusLabel(): string | null {
  if (audioStatus() === "preview-clock") return "Preview";
  return currentTrack().isLocal ? "Local" : null;
}

function StatusChip() {
  const palette = () => activeMatugen();
  return (
    <View
      style={{
        flexShrink: 0,
        paddingHorizontal: 10,
        paddingVertical: 3,
        borderRadius: 8,
        backgroundColor: palette().secondaryContainer,
      }}
    >
      <Text style={{ color: palette().onSecondaryContainer, fontSize: 11, fontWeight: "600" }}>
        {statusLabel()}
      </Text>
    </View>
  );
}

function TrackHeading(props: { stacked: boolean }) {
  const palette = () => activeMatugen();
  return (
    // Beside the button the bar comes out of, where there is one
    <View style={{ gap: 4, paddingRight: props.stacked ? BAR_WIDTH + 12 : 0 }}>
      <Text
        testID="np-title"
        style={{
          color: palette().onSurface,
          fontSize: props.stacked ? 24 : 36,
          lineHeight: props.stacked ? 30 : 42,
          fontWeight: "700",
          letterSpacing: props.stacked ? -0.4 : -0.8,
          numberOfLines: 2,
        }}
      >
        {currentTrack().title}
      </Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Text
          style={{
            flexShrink: 1,
            color: palette().onSurfaceVariant,
            fontSize: props.stacked ? 14 : 16,
            lineHeight: 22,
            fontWeight: "500",
            numberOfLines: 1,
          }}
        >
          {currentTrack().artist} · {currentTrack().album}
        </Text>
        <If when={statusLabel() !== null}>
          <StatusChip />
        </If>
      </View>
    </View>
  );
}

/** The main action: a circle that offers to play, a rounded square while it does. */
function PlayButton() {
  const HEIGHT = 72;
  const palette = () => activeMatugen();
  return (
    <View
      testID="np-play-pause"
      role="button"
      accessibilityLabel={isPlaying() ? "Pause" : "Play"}
      onPress={() => togglePlayPause()}
      style={{
        width: 84,
        height: HEIGHT,
        borderRadius: isPlaying() ? 22 : HEIGHT / 2,
        backgroundColor: palette().primary,
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
        transitionProperty: "border-radius, background-color, transform",
        transitionTimingFunction: "spring(420, 28)",
      }}
      hoverStyle={{ backgroundColor: palette().primaryLight }}
      activeStyle={{ borderRadius: 16, scale: 0.95 }}
    >
      <Icon name={isPlaying() ? "pause" : "play"} size={30} color={palette().onPrimary} />
    </View>
  );
}

function Transport() {
  return (
    <View
      style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }}
    >
      <IconButton
        icon="shuffle"
        label="Shuffle"
        selected={shuffle()}
        onPress={() => toggleShuffle()}
      />
      <IconButton
        icon="skip-back"
        label="Previous track"
        tone="tonal"
        width={60}
        height={56}
        iconSize={24}
        onPress={() => skipPrev()}
      />
      <PlayButton />
      <IconButton
        icon="skip-forward"
        label="Next track"
        tone="tonal"
        width={60}
        height={56}
        iconSize={24}
        onPress={() => skipNext()}
      />
      <IconButton
        icon={repeatMode() === "one" ? "repeat-one" : "repeat"}
        label="Repeat"
        selected={repeatMode() !== "off"}
        onPress={() => cycleRepeatMode()}
      />
    </View>
  );
}

export function PlayerControls(props: { stacked: boolean }) {
  return (
    <View style={{ gap: props.stacked ? 8 : 14 }}>
      <TrackHeading stacked={props.stacked} />
      <WavyProgress />
      <Transport />
    </View>
  );
}

/**
 * What acts on the track, and what the other side shows. With room for `onePane` only, the
 * choice shown turns off again, back to the cover.
 */
export function PlayerChoices(props: { onePane: boolean }) {
  const liked = () => isLiked(currentTrack().id);
  const shows = (panel: NowPlayingPanel) =>
    nowPlayingPanel() === panel && (!props.onePane || nowPlayingPanelOpen());
  const choose = (panel: NowPlayingPanel) => {
    closePlayerMenus();
    if (props.onePane && shows(panel)) nowPlayingPanelOpen.set(false);
    else showPanel(panel);
  };
  return (
    <>
      <IconButton
        hint="left"
        icon={liked() ? "heart-filled" : "heart"}
        label={liked() ? "Unlike track" : "Like track"}
        iconColor={liked() ? "#fb7185" : undefined}
        onPress={() => toggleLike(currentTrack().id)}
      />
      <IconButton
        hint="left"
        testID="np-volume-btn"
        icon={muted() || volume() === 0 ? "volume-muted" : "volume"}
        label="Volume"
        selected={volumePopoverOpen()}
        onPress={() => {
          moreMenuOpen.set(false);
          volumePopoverOpen.update((v) => !v);
        }}
      />
      <IconButton
        hint="left"
        testID="np-lyrics-btn"
        icon="lyrics"
        label="Lyrics"
        selected={shows("lyrics")}
        onPress={() => choose("lyrics")}
      />
      <IconButton
        hint="left"
        testID="np-queue-btn"
        icon="queue"
        label="Queue"
        selected={shows("queue")}
        onPress={() => choose("queue")}
      />
      <IconButton
        hint="left"
        testID="np-more-btn"
        // The dots are what closes a bar that can be closed
        icon={props.onePane ? "sliders" : "more"}
        label="More options"
        selected={moreMenuOpen()}
        onPress={() => {
          volumePopoverOpen.set(false);
          moreMenuOpen.update((v) => !v);
        }}
      />
    </>
  );
}

export const BAR_PADDING = 6;
export const BAR_GAP = 4;
/** As wide as the bar, which it turns into. */
export const BAR_WIDTH = 56;

/** Material's floating toolbar. */
export function PlayerToolbar() {
  return (
    <View
      onPress={() => {}}
      style={{
        alignItems: "center",
        gap: BAR_GAP,
        padding: BAR_PADDING,
        borderRadius: BAR_WIDTH / 2,
        backgroundColor: activeMatugen().surfaceContainerHigh,
        boxShadow: "0 6px 20px rgba(0, 0, 0, 0.36)",
      }}
    >
      <PlayerChoices onePane={false} />
    </View>
  );
}
